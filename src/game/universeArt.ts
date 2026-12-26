import { drawGlow, getForgedArt } from "./forgedArt";
import type { BackdropView } from "./forgedWorlds";
import type { Universe } from "./universe";

/** ES-30 — the sky of a universe: one of the forged ones, its own worlds and its own light. */
const PLANET_CELL = 480;
const share = (value: number): number => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.5;
const veils = new Map<string, CanvasGradient>();
const veil = (ctx: CanvasRenderingContext2D, key: string, x: number, y: number, r: number, color: string, alpha: string): CanvasGradient => {
  let made = veils.get(key);
  if (!made) {
    if (veils.size > 24) veils.clear();
    made = ctx.createRadialGradient(x, y, 0, x, y, r);
    made.addColorStop(0, color + alpha);
    made.addColorStop(0.55, `${color}${Math.round(parseInt(alpha, 16) * 0.42).toString(16).padStart(2, "0")}`);
    made.addColorStop(1, `${color}00`);
    veils.set(key, made);
  }
  return made;
};
/** Its light on one side and its night on the other. It goes over any sky, the climbing one too. */
export const gradeUniverse = (ctx: CanvasRenderingContext2D, universe: Universe, width: number, height: number): void => {
  const side = universe.seed % 2 ? 0.2 : 0.8, wide = Math.max(width, height), size = `${Math.round(width)}x${Math.round(height)}`;
  ctx.save();
  ctx.fillStyle = veil(ctx, `${universe.code}/b/${size}`, width * (1 - side), height * 0.95, wide * 1.05, universe.shade, "b8");
  ctx.fillRect(0, 0, width, height);
  // Light is added, never painted over: the clouds keep their depth.
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = veil(ctx, `${universe.code}/a/${size}`, width * side, height * 0.12, wide * 0.8, universe.color, "44");
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
};
/** Until its picture comes in there is only its night: never the sky of another world. */
export const drawUniverseSky = (ctx: CanvasRenderingContext2D, universe: Universe, width: number, height: number, view: BackdropView, lite: boolean): boolean => {
  const sky = getForgedArt(universe.sky);
  const panX = share(view.panX), panY = share(view.panY), flip = universe.seed % 4 > 1;
  if (!sky) {
    ctx.fillStyle = universe.shade;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.save();
    const scale = Math.max(width / sky.naturalWidth, height / sky.naturalHeight) * 1.18, w = sky.naturalWidth * scale, h = sky.naturalHeight * scale;
    if (flip) { ctx.translate(width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(sky, -(w - width) * (flip ? 1 - panX : panX), -(h - height) * panY, w, h);
    ctx.restore();
  }
  const planets = lite ? null : getForgedArt("planets");
  if (planets) for (const [index, { cell, x, y, size, depth }] of universe.bodies.entries()) {
    const px = x * width - (panX - 0.5) * 900 * depth, py = y * height - (panY - 0.5) * 620 * depth, side = size * Math.min(1.25, Math.max(0.7, height / 720));
    // The large one shines with the light of the universe.
    if (index === 0) drawGlow(ctx, px, py, side * 0.72, universe.color, 0.34);
    ctx.drawImage(planets, cell % 3 * PLANET_CELL, Math.floor(cell / 3) * PLANET_CELL, PLANET_CELL, PLANET_CELL, px - side / 2, py - side / 2, side, side);
  }
  ctx.fillStyle = "#eaf2ff";
  for (let dust = 0; dust < (lite ? 26 : 60); dust += 1) {
    const seed = Math.imul(dust + 401 ^ universe.seed, 1_540_483_477) >>> 0, depth = dust % 3 === 0 ? 0.62 : 0.34, r = dust % 3 === 0 ? 2.2 : 1.4;
    const x = ((seed % 3_001 - panX * 1_500 * depth) % (width + 8) + width + 8) % (width + 8) - 4, y = (((seed >>> 9) % 1_999 - panY * 900 * depth) % (height + 8) + height + 8) % (height + 8) - 4;
    ctx.globalAlpha = (dust % 3 === 0 ? 0.55 : 0.32) * (0.7 + 0.3 * Math.sin(view.time * 0.002 + dust));
    ctx.fillRect(x, y, r, r);
  }
  ctx.globalAlpha = 1;
  return true;
};
