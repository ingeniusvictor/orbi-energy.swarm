import { drawEnergyPose } from "./energyPoses";
import { drawGlow, getForgedArt, prewarmForgedArt } from "./forgedArt";
import { drawForgedOrbi } from "./forgedOrbis";
import type { Resident, PlaceId } from "./nexus";
import { drawMemorySpark } from "./memorySpark";
import type { NexusLayout, Spot } from "./nexusLayout";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import { getEvo8VisualStage } from "./orbiEvolution";
import { drawOrbiFace, type OrbiMood } from "./orbiFeelings";
import type { OrbiEnergyId } from "./types";

/** ES-25C — paints the station. Every place was photographed asleep and awake; here one fades over the other. */
const CELL = 440;
const CELLS: Readonly<Record<PlaceId, readonly [number, number]>> = {
  FLY: [0, 0], HANGAR: [1, 0], TACTICS: [2, 0], CODEX: [3, 0], SETTINGS: [0, 1], CONTROLS: [1, 1], ABOUT: [2, 1],
};
/** The light each place gives, and the one that runs through its cable. */
export const PLACE_LIGHT: Readonly<Record<PlaceId, string>> = {
  FLY: "#ffd166", HANGAR: "#ffb84d", TACTICS: "#7fe3ff", CODEX: "#c89bff", SETTINGS: "#7dffb0", CONTROLS: "#ff9aa8", ABOUT: "#8fb4ff",
};
const MOONS = { ASTERIA: ["worldAsteria", "#8fd8ff"], FERRUM: ["worldFerrum", "#ffb060"], PYRA: ["worldPyra", "#ff7a3c"] } as const;
export const prewarmNexus = (): void => prewarmForgedArt(["nexusOff", "nexusOn", "orbis", "energyPoses", "worldAsteria", "worldFerrum", "worldPyra"]);

export interface NexusActor { resident: Resident; mood: OrbiMood; x: number; y: number; scale: number; behind: boolean; hasWord: boolean; speaking: boolean }
export interface NexusFrame {
  width: number;
  height: number;
  time: number;
  layout: NexusLayout;
  /** 0 asleep, 1 awake, and everything between while a lamp warms up. */
  glow: Readonly<Record<string, number>>;
  actors: readonly NexusActor[];
  /** The place under the finger, the pointer or the keyboard. */
  near: PlaceId | null;
  look: { x: number; y: number } | null;
  still: boolean;
}

const ORDER: readonly PlaceId[] = ["TACTICS", "CODEX", "HANGAR", "CONTROLS", "FLY", "SETTINGS", "ABOUT"];
const float = (index: number, time: number, still: boolean): number => still ? 0 : Math.sin(time * .0006 + index * 1.7) * 3.2;

const cable = (from: Spot, to: Spot, bobFrom: number, bobTo: number) => {
  const x0 = from.x, y0 = from.y + from.size * .22 + bobFrom, x1 = to.x, y1 = to.y + to.size * .17 + bobTo;
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: Math.max(y0, y1) + Math.abs(x1 - x0) * .20 };
};

const drawPlace = (ctx: CanvasRenderingContext2D, id: PlaceId, spot: Spot, awake: number, lift: number, bob: number): void => {
  const off = getForgedArt("nexusOff"), on = getForgedArt("nexusOn");
  const [column, row] = CELLS[id], size = spot.size * (1 + lift * .05), half = size / 2;
  const paint = (art: HTMLImageElement | null, alpha: number) => {
    if (!art || alpha <= .01) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(art, column * CELL, row * CELL, CELL, CELL, spot.x - half, spot.y - half + bob, size, size);
  };
  if (awake > .02) { ctx.globalAlpha = 1; drawGlow(ctx, spot.x, spot.y + bob, size * .56, PLACE_LIGHT[id], (.20 + lift * .18) * awake); }
  else if (lift > 0) drawGlow(ctx, spot.x, spot.y + bob, size * .5, "#5f7bd0", .22);
  if (awake < .995) paint(off, 1);
  paint(on, awake);
  ctx.globalAlpha = 1;
};

const drawActor = (ctx: CanvasRenderingContext2D, actor: NexusActor, index: number, frame: NexusFrame): void => {
  const { resident, x, y, scale } = actor;
  const { color } = getCollectibleEnergyDefinition(resident.energy), stage = getEvo8VisualStage(resident.level);
  const hop = actor.speaking && !frame.still ? -Math.abs(Math.sin(frame.time * .009)) * 3 : 0;
  ctx.save();
  ctx.translate(x, y + hop);
  ctx.scale(scale, scale);
  if (actor.speaking || actor.hasWord) drawGlow(ctx, 0, 0, 34, color, actor.speaking ? .5 : .3);
  const body = { x: 0, y: 0, targetX: 0, targetY: 0, color, energyId: resident.energy, evolutionStage: stage, flashTicks: 0 };
  drawForgedOrbi(ctx, body, index, frame.time, 0);
  drawOrbiFace(ctx, body, { mood: actor.mood, open: 1 }, frame.look ? { x: frame.look.x - x, y: frame.look.y - y } : null, index, frame.time);
  if (resident.trait) drawMemorySpark(ctx, 10.5, index, frame.time);
  if (actor.hasWord && !actor.speaking) {
    // Three small lights over whoever has something to tell.
    for (let dot = 0; dot < 3; dot += 1) {
      const beat = frame.still ? 1 : .55 + .45 * Math.sin(frame.time * .005 - dot * .9);
      ctx.globalAlpha = beat;
      ctx.fillStyle = "#fff4cf";
      ctx.beginPath();
      ctx.arc((dot - 1) * 5.4, -23, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
};

export const drawNexus = (ctx: CanvasRenderingContext2D, frame: NexusFrame): void => {
  const { width, height, time, layout, glow, still } = frame;
  ctx.clearRect(0, 0, width, height);
  // The worlds that got their light back are seen from home.
  for (const id of ["ASTERIA", "FERRUM", "PYRA"] as const) {
    const [art, color] = MOONS[id], spot = layout.moons[id], awake = glow[id] ?? 0, image = getForgedArt(art);
    if (awake > 0) { ctx.globalAlpha = 1; drawGlow(ctx, spot.x, spot.y, spot.size * .8, color, .34 * awake); }
    if (!image) continue;
    ctx.globalAlpha = .16 + .84 * awake;
    ctx.drawImage(image, spot.x - spot.size / 2, spot.y - spot.size / 2, spot.size, spot.size);
    ctx.globalAlpha = 1;
  }
  const bobs = Object.fromEntries(ORDER.map((id, index) => [id, float(index, time, still)])) as Record<PlaceId, number>;
  const heart = layout.places.FLY, fire = glow.FLY ?? 0;
  frame.actors.forEach((actor, index) => { if (actor.behind) drawActor(ctx, actor, index, frame); });
  // Cables: dead rope until both ends are awake, then light that travels.
  ctx.lineCap = "round";
  for (const id of ORDER) {
    if (id === "FLY") continue;
    const line = cable(heart, layout.places[id], bobs.FLY, bobs[id]), alive = fire * (glow[id] ?? 0);
    const trace = () => { ctx.beginPath(); ctx.moveTo(line.x0, line.y0); ctx.quadraticCurveTo(line.cx, line.cy, line.x1, line.y1); ctx.stroke(); };
    ctx.globalAlpha = .9;
    ctx.strokeStyle = "#1c2748";
    ctx.lineWidth = 3.4;
    trace();
    if (alive <= .02) continue;
    ctx.globalAlpha = .3 * alive;
    ctx.strokeStyle = PLACE_LIGHT[id];
    ctx.lineWidth = 5;
    trace();
    ctx.globalAlpha = .85 * alive;
    ctx.lineWidth = 1.4;
    trace();
    for (let pulse = 0; pulse < 3; pulse += 1) {
      const t = still ? (pulse + .5) / 3 : (time * .00022 + pulse / 3) % 1, u = 1 - t;
      const x = u * u * line.x0 + 2 * u * t * line.cx + t * t * line.x1, y = u * u * line.y0 + 2 * u * t * line.cy + t * t * line.y1;
      ctx.globalAlpha = alive;
      drawGlow(ctx, x, y, 9, PLACE_LIGHT[id], .9);
    }
  }
  ctx.globalAlpha = 1;
  for (const id of ORDER) drawPlace(ctx, id, layout.places[id], glow[id] ?? 0, frame.near === id ? 1 : 0, bobs[id]);
  drawLamps(ctx, frame, bobs.FLY);
  frame.actors.forEach((actor, index) => { if (!actor.behind) drawActor(ctx, actor, index, frame); });
  const { energy } = layout.stage;
  ctx.save();
  ctx.translate(energy.x, energy.y);
  drawGlow(ctx, 0, 0, energy.size * .7, "#ffd166", .22);
  const look = frame.look;
  drawEnergyPose(ctx, {
    x: 0, y: 0, time, paused: false, bankRadians: 0, damageHighlightStrength: 0, size: energy.size,
    lookX: look ? Math.max(-1, Math.min(1, (look.x - energy.x) / (width * .4))) : Math.sin(time * .0004) * .5,
    lookY: look ? Math.max(-1, Math.min(1, (look.y - energy.y) / (height * .4))) : -.15,
  });
  ctx.restore();
};

const LAMPS: readonly OrbiEnergyId[] = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM"];
/** Nine lamps on the rim of the reactor, one for each energy that is home, and a crown for the Summit. */
const drawLamps = (ctx: CanvasRenderingContext2D, { layout, glow, time, still }: NexusFrame, bob: number): void => {
  const { x, y, size } = layout.places.FLY;
  LAMPS.forEach((energy, index) => {
    const share = (index + .5) / LAMPS.length, turn = Math.PI * (1.04 - share * 1.08);
    const lx = x + Math.cos(turn) * size * .298, ly = y + size * .092 + Math.sin(turn) * size * .108 + bob, lit = glow[`ORBI/${energy}`] ?? 0;
    const { color } = getCollectibleEnergyDefinition(energy), r = Math.max(2.4, size * .0105);
    ctx.fillStyle = "#121a33";
    ctx.beginPath(); ctx.arc(lx, ly, r * 1.5, 0, Math.PI * 2); ctx.fill();
    if (lit > 0) {
      ctx.globalAlpha = lit;
      drawGlow(ctx, lx, ly, r * 5.5, color, .8);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(lx, ly, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(lx - r * .25, ly - r * .3, r * .36, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  });
  const crown = glow.SUMMIT ?? 0;
  if (crown > 0) for (let ray = 0; ray < 5; ray += 1) {
    const angle = -Math.PI / 2 + (ray - 2) * .34, from = size * .035, to = size * (.085 + (ray === 2 ? .035 : 0)) * (still ? 1 : 1 + .06 * Math.sin(time * .003 + ray));
    const cx = x, cy = y - size * .415 + bob;
    ctx.globalAlpha = crown * .9;
    ctx.strokeStyle = "#fff0b8";
    ctx.lineWidth = Math.max(1.4, size * .007);
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(angle) * from, cy + Math.sin(angle) * from); ctx.lineTo(cx + Math.cos(angle) * to, cy + Math.sin(angle) * to); ctx.stroke();
    ctx.globalAlpha = 1;
  }
};
