import { paintAsteriaGrade } from "./asteriaPremiumRenderer";
import { drawGlow, getForgedArt, isForgedArtArriving, prewarmForgedArt, type ForgedArtId } from "./forgedArt";
import { prewarmAscent } from "./ascentSky";
import { BiomeType } from "./types";

/**
 * ES-14C — world backdrops with real depth: each layer moves at its own speed
 * and answers to the camera, so flying up or sideways is felt. Scenery only:
 * no collisions, timers or actors. Returns false until the art is ready.
 */
export interface BackdropView {
  /** Camera position in the 1600x960 arena, normalised to 0..1. */
  readonly panX: number;
  readonly panY: number;
  readonly time: number;
}
export const RESTING_VIEW: BackdropView = { panX: 0.5, panY: 0.5, time: 0 };

const HEIGHT = 480;
/** Extra art height that vertical parallax can reveal without a gap. */
const OVERSCAN = 1.1;
/** World units of sideways parallax between both arena borders. */
const PAN_UNITS = 420;
const unit = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.5;
const wrap = (n: number, period: number): number => ((n % period) + period) % period;

const drawLayer = (
  ctx: CanvasRenderingContext2D, art: HTMLImageElement | HTMLCanvasElement, width: number,
  travel: number, depth: number, view: BackdropView,
  /** Share of the art above which this layer is empty: never paint air. */
  top = 0,
): void => {
  const artWidth = "naturalWidth" in art ? art.naturalWidth : art.width;
  const artHeight = "naturalHeight" in art ? art.naturalHeight : art.height;
  const height = HEIGHT * OVERSCAN;
  const tile = height * (artWidth / artHeight);
  const slack = height - HEIGHT;
  // Nearer layers slide more; the bottom edge always stays covered.
  const y = -slack * (0.5 + (unit(view.panY) - 0.5) * Math.min(1, 0.35 + depth));
  const offset = wrap(travel * depth + unit(view.panX) * PAN_UNITS * depth, tile);
  for (let x = -offset; x < width; x += tile) {
    // Half a unit of overlap hides hairlines between scaled tiles.
    ctx.drawImage(art, 0, artHeight * top, artWidth, artHeight * (1 - top),
      x, y + height * top, tile + 0.5, height * (1 - top));
  }
};

const hash = (n: number): number => Math.imul((n | 0) ^ 0x5bd1e995, 1540483477) >>> 0;

const drawEmbers = (
  ctx: CanvasRenderingContext2D, width: number, travel: number,
  time: number, count: number, colors: readonly string[], sway: number,
): void => {
  for (let i = 0; i < count; i += 1) {
    const seed = hash(i + 17);
    const speed = 0.012 + (seed % 100) / 4200;
    const life = wrap(time * speed + (seed % 997), 520);
    const x = wrap((seed % 4093) - travel * (0.35 + (seed % 7) / 20) +
      Math.sin(time * 0.0009 + i) * sway, width + 60) - 30;
    const y = 470 - life;
    const fade = Math.min(1, life / 60) * Math.max(0, 1 - life / 470);
    drawGlow(ctx, x, y, 3 + (seed % 5), colors[seed % colors.length], fade * 0.85);
  }
};

const vignettes = new Map<string, HTMLCanvasElement>();

/** One small stretched image per tint instead of a gradient every frame. */
const drawVignette = (
  ctx: CanvasRenderingContext2D, width: number, height: number, rgb: string, edge: number,
): void => {
  const key = `${rgb}/${edge}`;
  let image = vignettes.get(key);
  if (!image) {
    image = document.createElement("canvas");
    image.width = 192;
    image.height = 96;
    const paint = image.getContext("2d");
    if (!paint) return;
    const shade = paint.createRadialGradient(96, 48, 40, 96, 48, 118);
    shade.addColorStop(0, `rgba(${rgb},0)`);
    shade.addColorStop(0.5, `rgba(${rgb},${edge * 0.3})`);
    shade.addColorStop(1, `rgba(${rgb},${edge})`);
    paint.fillStyle = shade;
    paint.fillRect(0, 0, 192, 96);
    vignettes.set(key, image);
  }
  ctx.drawImage(image, 0, 0, width, height);
};

const FERRUM_ART: readonly ForgedArtId[] = ["ferrumFar", "ferrumMid", "ferrumNear"];
const PYRA_ART: readonly ForgedArtId[] = ["pyraFar", "pyraMid", "pyraNear", "pyraLandmarks"];

/** Quiet stars while a world's art is on its way; false once it has failed. */
const drawArrivingSky = (
  ctx: CanvasRenderingContext2D, width: number, view: BackdropView,
  art: readonly ForgedArtId[], glow: string,
): boolean => {
  if (!isForgedArtArriving(art)) return false;
  drawQuietStars(ctx, width, view, glow);
  return true;
};

/** Calm space, in place of a world that has not come in yet. */
export const drawQuietStars = (
  ctx: CanvasRenderingContext2D, width: number, view: BackdropView, glow: string,
): void => {
  ctx.save();
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#050814");
  sky.addColorStop(1, glow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, HEIGHT);
  ctx.fillStyle = "#dbe7ff";
  for (let seed = 0; seed < 90; seed += 1) {
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(view.time * 0.002 + seed);
    const size = 1 + (seed % 3) * 0.5;
    ctx.fillRect((seed * 197.3) % width, (seed * 83.7) % HEIGHT, size, size);
  }
  ctx.restore();
};

export const drawForgedFerrum = (
  ctx: CanvasRenderingContext2D, travel: number, width: number,
  view: BackdropView = RESTING_VIEW,
): boolean => {
  const far = getForgedArt("ferrumFar");
  const mid = getForgedArt("ferrumMid");
  const near = getForgedArt("ferrumNear");
  if (!far || !mid || !near) return drawArrivingSky(ctx, width, view, FERRUM_ART, "#1b1220");
  ctx.save();
  drawLayer(ctx, far, width, travel, 0.08, view);
  drawLayer(ctx, mid, width, travel, 0.3, view, 0.04);
  // Light of the iron planet, breathing from below.
  const breath = 0.13 + Math.sin(view.time * 0.0011) * 0.04;
  const heat = ctx.createLinearGradient(0, 230, 0, HEIGHT);
  heat.addColorStop(0, "rgba(255,120,40,0)");
  heat.addColorStop(1, `rgba(255,120,40,${breath.toFixed(3)})`);
  ctx.fillStyle = heat;
  ctx.fillRect(0, 230, width, HEIGHT - 230);
  drawLayer(ctx, near, width, travel, 0.72, view, 0.66);
  drawEmbers(ctx, width, travel, view.time, 18, ["#ffb347", "#ff7a2e", "#ffd98a"], 16);
  drawVignette(ctx, width, HEIGHT, "3,5,16", 0.6);
  ctx.restore();
  return true;
};

let asteriaVeil: HTMLCanvasElement | null = null;
/** Readability grade, haze and vignette in one picture: one veil a frame instead of four. */
const getAsteriaVeil = (): HTMLCanvasElement | null => {
  if (asteriaVeil) return asteriaVeil;
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = HEIGHT / 2;
  const paint = canvas.getContext("2d");
  if (!paint) return null;
  paint.scale(0.5, 0.5);
  paintAsteriaGrade(paint, 800);
  const haze = paint.createLinearGradient(0, 0, 0, HEIGHT);
  haze.addColorStop(0, "rgba(18,30,72,0.34)");
  haze.addColorStop(0.55, "rgba(22,28,66,0.46)");
  haze.addColorStop(1, "rgba(10,14,40,0.55)");
  paint.fillStyle = haze;
  paint.fillRect(0, 0, 800, HEIGHT);
  drawVignette(paint, 800, HEIGHT, "3,5,16", 0.55);
  asteriaVeil = canvas;
  return canvas;
};

/**
 * ASTERIA keeps its approved panoramas. Haze and floating motes push that
 * very detailed art behind the actors, which used to get lost in it.
 */
export const drawAsteriaAtmosphere = (
  ctx: CanvasRenderingContext2D, width: number, view: BackdropView,
): void => {
  ctx.save();
  const veil = getAsteriaVeil();
  if (veil) ctx.drawImage(veil, 0, 0, width, HEIGHT);
  for (let i = 0; i < 26; i += 1) {
    const seed = hash(i + 907);
    const x = wrap((seed % 3989) + view.time * (0.006 + (i % 5) * 0.002) - unit(view.panX) * 260, width + 40) - 20;
    const y = wrap((seed >>> 10) % 977 + Math.sin(view.time * 0.0006 + i) * 18 - unit(view.panY) * 90, HEIGHT);
    drawGlow(ctx, x, y, 3 + (i % 4) * 1.6, i % 3 ? "#8fe3ff" : "#ffe7a3", 0.3 + 0.2 * Math.sin(view.time * 0.002 + i));
  }
  ctx.restore();
};

/** One grade per PYRA scene, so the six sectors keep their own mood. */
const PYRA_GRADES = [
  ["#3a1d5c", 0.54], ["#7a2412", 0.32], ["#8a5410", 0.4],
  ["#5a1660", 0.56], ["#8c1a10", 0.42], ["#6a0f45", 0.56],
] as const;
let gradedSky: { scene: number; canvas: HTMLCanvasElement } | null = null;

/** The grade is painted into the far layer once per scene, not every frame. */
const getGradedSky = (far: HTMLImageElement, scene: number): HTMLImageElement | HTMLCanvasElement => {
  if (gradedSky?.scene === scene) return gradedSky.canvas;
  const canvas = gradedSky?.canvas ?? document.createElement("canvas");
  canvas.width = far.naturalWidth;
  canvas.height = far.naturalHeight;
  const paint = canvas.getContext("2d");
  if (!paint) return far;
  const [tint, strength] = PYRA_GRADES[scene % PYRA_GRADES.length];
  paint.drawImage(far, 0, 0);
  paint.globalCompositeOperation = "soft-light";
  paint.globalAlpha = strength;
  paint.fillStyle = tint;
  paint.fillRect(0, 0, canvas.width, canvas.height);
  gradedSky = { scene, canvas };
  return canvas;
};
const LANDMARK_CELL_W = 756;
const LANDMARK_CELL_H = 504;
const LANDMARK_PERIOD = 940;

export const drawForgedPyra = (
  ctx: CanvasRenderingContext2D, travel: number, width: number,
  scene: number, view: BackdropView = RESTING_VIEW,
): boolean => {
  const far = getForgedArt("pyraFar");
  const mid = getForgedArt("pyraMid");
  const near = getForgedArt("pyraNear");
  const landmarks = getForgedArt("pyraLandmarks");
  if (!far || !mid || !near || !landmarks) return drawArrivingSky(ctx, width, view, PYRA_ART, "#2a0d14");
  ctx.save();
  drawLayer(ctx, getGradedSky(far, scene), width, travel, 0.08, view);
  const depth = 0.2;
  const drift = travel * depth + unit(view.panX) * PAN_UNITS * depth;
  const baseCell = Math.floor(drift / LANDMARK_PERIOD);
  const lift = -(HEIGHT * (OVERSCAN - 1)) * (unit(view.panY) - 0.5) * 0.55;
  for (let cell = baseCell - 1; cell * LANDMARK_PERIOD - drift < width; cell += 1) {
    const h = 292, w = h * (LANDMARK_CELL_W / LANDMARK_CELL_H);
    ctx.drawImage(landmarks, (scene % 3) * LANDMARK_CELL_W, Math.floor(scene / 3) * LANDMARK_CELL_H,
      LANDMARK_CELL_W, LANDMARK_CELL_H,
      cell * LANDMARK_PERIOD - drift + 270,
      // It floats: slowly, and each one at its own moment.
      372 - h + lift + Math.sin(view.time * 0.0005 + cell * 2.1) * 7, w, h);
  }
  drawLayer(ctx, mid, width, travel, 0.32, view, 0.04);
  drawLayer(ctx, near, width, travel, 0.72, view, 0.66);
  // Light rising from the burning planet.
  const beat = 0.2 + Math.sin(view.time * 0.0014) * 0.05;
  ctx.globalCompositeOperation = "lighter";
  const heat = ctx.createLinearGradient(0, 270, 0, HEIGHT);
  heat.addColorStop(0, "rgba(255,90,20,0)");
  heat.addColorStop(1, `rgba(255,90,20,${beat.toFixed(3)})`);
  ctx.fillStyle = heat;
  ctx.fillRect(0, 270, width, HEIGHT - 270);
  ctx.globalCompositeOperation = "source-over";
  drawEmbers(ctx, width, travel, view.time, 26, ["#ff8a2a", "#ffc15a", "#ff5a1e"], 26);
  drawVignette(ctx, width, HEIGHT, "14,3,14", 0.66);
  ctx.restore();
  return true;
};

export const forgedSkyId = (biome: BiomeType): ForgedArtId => `space_${biome}`;

/** Asks for a world's layers before its first frame needs them. */
export const prewarmWorldArt = (route: boolean, world: string, upright = false): void => {
  prewarmForgedArt(["laws", "missions", "relics"]);
  if (upright) {
    // ES-24B: a phone held upright asks for its own sky, and only for that one.
    if (route) prewarmAscent(world.startsWith("FERRUM") ? "FERRUM" : world.startsWith("PYRA") ? "PYRA" : "ASTERIA");
    else Object.values(BiomeType).forEach(prewarmAscent);
    return;
  }
  if (!route) prewarmForgedArt(Object.values(BiomeType).map(forgedSkyId));
  else if (world.startsWith("FERRUM")) prewarmForgedArt(FERRUM_ART);
  else if (world.startsWith("PYRA")) prewarmForgedArt(PYRA_ART);
};

const PLANET_CELL = 480;
/** x, y in screen units; diameter; parallax. Atlas order: see pack_world.py. */
const SKY_PLANETS: Readonly<Record<BiomeType, readonly (readonly [number, number, number, number, number])[]>> = {
  [BiomeType.SOLAR_PLAINS]: [[1, 0.72, 0.24, 330, 0.1], [2, 0.2, 0.66, 62, 0.2]],
  [BiomeType.DEEP_WATER]: [[0, 0.24, 0.3, 190, 0.1], [2, 0.8, 0.68, 54, 0.2]],
  [BiomeType.CYBER_VOID]: [[5, 0.76, 0.28, 168, 0.1], [2, 0.26, 0.7, 46, 0.2]],
  [BiomeType.ACID_SWAMP]: [[3, 0.26, 0.28, 186, 0.1], [2, 0.82, 0.62, 58, 0.2]],
  [BiomeType.MAGMA_CHAMBER]: [[4, 0.74, 0.27, 340, 0.1], [5, 0.2, 0.66, 66, 0.2]],
  [BiomeType.QUANTUM_NEXUS]: [[4, 0.24, 0.3, 300, 0.1], [0, 0.82, 0.68, 74, 0.2]],
};

/** Campaign sky: painted nebula, lit planets and drifting near dust. */
export const drawForgedSpace = (
  ctx: CanvasRenderingContext2D, biome: BiomeType, width: number, height: number,
  view: BackdropView, planetsVisible: boolean, danger: boolean,
): boolean => {
  const sky = getForgedArt(forgedSkyId(biome));
  if (!sky) return false;
  const panX = unit(view.panX), panY = unit(view.panY);
  ctx.save();
  const scale = Math.max(width / sky.naturalWidth, height / sky.naturalHeight) * 1.16;
  const w = sky.naturalWidth * scale, h = sky.naturalHeight * scale;
  ctx.drawImage(sky, -(w - width) * panX, -(h - height) * panY, w, h);
  const planets = planetsVisible ? getForgedArt("planets") : null;
  if (planets) for (const [cell, px, py, size, depth] of SKY_PLANETS[biome]) {
    ctx.drawImage(planets, (cell % 3) * PLANET_CELL, Math.floor(cell / 3) * PLANET_CELL, PLANET_CELL, PLANET_CELL,
      px * width - size / 2 - (panX - 0.5) * 900 * depth,
      py * height - size / 2 - (panY - 0.5) * 620 * depth, size, size);
  }
  // Two sheets of near dust sell the speed the nebula cannot.
  ctx.fillStyle = "#dbeafe";
  for (let i = 0; i < 70; i += 1) {
    const seed = hash(i + 401);
    const depth = i % 3 === 0 ? 0.62 : 0.34;
    const x = wrap((seed % 3001) - panX * 1500 * depth, width + 8) - 4;
    const y = wrap((seed >>> 9) % 1999 - panY * 900 * depth, height + 8) - 4;
    ctx.globalAlpha = (i % 3 === 0 ? 0.55 : 0.32) * (0.7 + 0.3 * Math.sin(view.time * 0.002 + i));
    const r = i % 3 === 0 ? 1.1 : 0.7;
    ctx.fillRect(x, y, r, r);
  }
  ctx.globalAlpha = 1;
  drawVignette(ctx, width, height, danger ? "48,4,18" : "2,4,14", 0.66);
  ctx.restore();
  return true;
};
