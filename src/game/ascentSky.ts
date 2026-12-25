/**
 * ES-24B — the sky of the way up. An endless nebula, worlds that take minutes
 * to pass, islands or foundries that are left below, loose rock close by and
 * dust that turns into lines when the pace grows. Scenery only: it reads how
 * far the battle has climbed and changes nothing.
 */
import { drawGlow, getForgedArt, getTintedCell, isForgedArtArriving, orElse, prewarmForgedArt, type ForgedArtId } from "./forgedArt";
import { drawNebula } from "./thirdElementArt";
import type { BiomeType } from "./types";

export type AscentPlace = `${BiomeType}` | "ASTERIA" | "FERRUM" | "PYRA";
export interface AscentView {
  width: number;
  height: number;
  /** Where the camera stands across the arena, 0 to 1. */
  panX: number;
  /** World units climbed, and how fast compared with cruising. */
  climbed: number;
  pace: number;
  time: number;
  danger: boolean;
  lite: boolean;
  planets: boolean;
  /** View units the thumbs cover: a quiet shade there keeps the buttons readable. */
  thumbs: number;
}

type Cell = readonly [number, number, number, number];
interface Body { art: ForgedArtId; cell: Cell; size: number; spin: number; sway: number }
interface Place { bodies: readonly Body[]; far: readonly Body[]; rocks: readonly number[]; tint: string; dust: string; wisp: readonly [string, string]; shade: string }

const TURN = Math.PI * 2;
const ISLAND = 576, PLANET = 480, ROCK = 240;
const planet = (index: number, size: number): Body =>
  ({ art: "planets", cell: [index % 3 * PLANET, Math.floor(index / 3) * PLANET, PLANET, PLANET], size, spin: 0, sway: 0 });
const of = (art: ForgedArtId, index: number, size: number, spin: number, sway: number): Body =>
  ({ art, cell: [index % 2 * ISLAND, Math.floor(index / 2) * ISLAND, ISLAND, ISLAND], size, spin, sway });
const monument = (index: number, size: number): Body =>
  ({ art: "pyraLandmarks", cell: [index % 3 * 756, Math.floor(index / 3) * 504, 756, 504], size, spin: 0, sway: 0.035 });
const PLAIN = [0, 1, 2, 3, 4, 5], HOT = [6, 7, 8, 1, 6, 8];
const moon = planet(2, 92), small = planet(5, 128);

const PLACES: Readonly<Record<AscentPlace, Place>> = {
  SOLAR_PLAINS: { far: [planet(1, 330), planet(2, 120)], bodies: [moon, planet(3, 130)], rocks: PLAIN, tint: "#c98a52", dust: "#ffe7c0", wisp: ["#ff9a3c", "#c2401c"], shade: "20,9,3" },
  DEEP_WATER: { far: [planet(0, 300), planet(2, 110)], bodies: [moon, planet(0, 120)], rocks: PLAIN, tint: "#5f8fc4", dust: "#c9f0ff", wisp: ["#2fa8d8", "#2d4fd0"], shade: "2,8,20" },
  CYBER_VOID: { far: [planet(5, 280), planet(2, 100)], bodies: [moon, small], rocks: PLAIN, tint: "#58a48c", dust: "#d3ffe9", wisp: ["#36c98a", "#1f8fb0"], shade: "2,16,14" },
  ACID_SWAMP: { far: [planet(3, 310), planet(2, 110)], bodies: [moon, planet(4, 130)], rocks: PLAIN, tint: "#b26a72", dust: "#ffdcd0", wisp: ["#ff5a48", "#a02a9a"], shade: "20,4,16" },
  MAGMA_CHAMBER: { far: [planet(4, 360), planet(5, 150)], bodies: [moon, small], rocks: PLAIN, tint: "#7f78c8", dust: "#e2dcff", wisp: ["#a05af0", "#3b6cf0"], shade: "6,6,28" },
  QUANTUM_NEXUS: { far: [planet(4, 320), planet(0, 150)], bodies: [moon, planet(5, 130)], rocks: PLAIN, tint: "#a070c0", dust: "#f4dcff", wisp: ["#f050b0", "#5b48e8"], shade: "14,4,28" },
  ASTERIA: {
    far: [planet(0, 380), planet(2, 130)], rocks: PLAIN, tint: "#7f9fd8", dust: "#dff4ff", wisp: ["#6fc4ff", "#8a5cf0"], shade: "4,10,34",
    bodies: [of("ascentIslands", 0, 310, 0, 0.03), of("ascentIslands", 2, 280, 0, 0.03), of("ascentIslands", 1, 330, 0, 0.022), of("ascentIslands", 3, 210, 0, 0.05)],
  },
  FERRUM: {
    far: [planet(1, 340), planet(2, 120)], rocks: PLAIN, tint: "#8c84a0", dust: "#ffe0b8", wisp: ["#e07a3a", "#27457e"], shade: "10,6,14",
    bodies: [of("ascentFoundry", 0, 330, 0.00007, 0), of("ascentFoundry", 1, 270, 0, 0.05), of("ascentFoundry", 2, 300, 0, 0.02), of("ascentFoundry", 3, 230, -0.00005, 0)],
  },
  PYRA: {
    far: [planet(4, 330), planet(1, 170)], rocks: HOT, tint: "#e6c4b8", dust: "#ffd0a0", wisp: ["#ff5a24", "#8c1a5a"], shade: "26,4,6",
    bodies: [0, 3, 1, 4, 2, 5].map((index) => monument(index, 330)),
  },
};

const wrap = (n: number, period: number): number => ((n % period) + period) % period;
/** The same place of the climb always shows the same thing. */
const dice = (index: number, salt: number): number => {
  const wave = Math.sin(index * 127.1 + salt * 311.7) * 43_758.5453;
  return wave - Math.floor(wave);
};
export const skyOf = (place: AscentPlace): ForgedArtId => `ascent_${place}`;
const artOf = (place: AscentPlace): ForgedArtId[] =>
  [skyOf(place), "ascentRocks", "clouds", ...new Set([...PLACES[place].far, ...PLACES[place].bodies].map(({ art }) => art))];
export const prewarmAscent = (place: AscentPlace): void => prewarmForgedArt(artOf(place));

/** Visits everything standing at one depth that the screen can show right now. */
export const visitDepth = (
  view: Pick<AscentView, "climbed" | "height">, depth: number, period: number, reach: number,
  visit: (index: number, y: number) => void,
): void => {
  const travelled = view.climbed * depth;
  for (let index = Math.ceil((travelled - view.height - reach) / period); index * period < travelled + reach; index += 1) {
    visit(index, travelled - index * period);
  }
};

const drawBody = (
  ctx: CanvasRenderingContext2D, body: Body, x: number, y: number, scale: number, turn: number, alpha: number,
): void => {
  const art = getForgedArt(body.art);
  if (!art) return;
  const [sx, sy, sw, sh] = body.cell, w = body.size * scale, h = w * sh / sw;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (turn !== 0) ctx.rotate(turn);
  ctx.drawImage(art, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  ctx.restore();
};

let shades: { key: string; canvas: HTMLCanvasElement } | null = null;
/** Borders, indicators and thumbs in one stretched picture instead of three gradients a frame. */
const getShade = (rgb: string, thumbs: number): HTMLCanvasElement | null => {
  const key = `${rgb}/${thumbs.toFixed(2)}`;
  if (shades?.key === key) return shades.canvas;
  const canvas = shades?.canvas ?? document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 192;
  const paint = canvas.getContext("2d");
  if (!paint) return null;
  const edge = paint.createRadialGradient(48, 92, 40, 48, 92, 116);
  edge.addColorStop(0, `rgba(${rgb},0)`);
  edge.addColorStop(1, `rgba(${rgb},0.62)`);
  paint.fillStyle = edge;
  paint.fillRect(0, 0, 96, 192);
  const top = paint.createLinearGradient(0, 0, 0, 34);
  top.addColorStop(0, `rgba(${rgb},0.55)`);
  top.addColorStop(1, `rgba(${rgb},0)`);
  paint.fillStyle = top;
  paint.fillRect(0, 0, 96, 34);
  if (thumbs > 0) {
    const from = 192 * (1 - thumbs) - 14, under = paint.createLinearGradient(0, from, 0, 192);
    under.addColorStop(0, `rgba(${rgb},0)`);
    under.addColorStop(1, `rgba(${rgb},0.6)`);
    paint.fillStyle = under;
    paint.fillRect(0, from, 96, 192 - from);
  }
  shades = { key, canvas };
  return canvas;
};

/** False only when the sky could not be loaded: then whoever asks draws the one it always had. */
export const drawAscentSky = (ctx: CanvasRenderingContext2D, place: AscentPlace, view: AscentView): boolean => {
  const { width, height, panX, climbed, pace, time, lite } = view;
  const { far, bodies, rocks, tint, dust, wisp, shade } = PLACES[place];
  const sky = getForgedArt(skyOf(place));
  if (!sky && !isForgedArtArriving([skyOf(place)])) return false;
  ctx.save();
  if (sky) {
    const w = width * 1.24, h = w * sky.naturalHeight / sky.naturalWidth;
    const x = -(w - width) * panX, down = wrap(climbed * 0.1, h);
    for (let y = down - h; y < height; y += h) ctx.drawImage(sky, x, y, w, h + 0.5);
  } else {
    ctx.fillStyle = `rgb(${shade})`;
    ctx.fillRect(0, 0, width, height);
  }
  const slide = (depth: number) => (0.5 - panX) * width * depth * 1.7;

  // Stars: two sheets, still sharp however dense the screen is.
  ctx.fillStyle = "#eaf2ff";
  for (let index = 0; index < (lite ? 46 : 90); index += 1) {
    const near = index % 3 === 0, depth = near ? 0.2 : 0.12;
    const x = wrap(dice(index, 1) * width * 1.3 + slide(depth), width * 1.3) - width * 0.15;
    const y = wrap(dice(index, 2) * height + climbed * depth, height + 6) - 3;
    ctx.globalAlpha = (near ? 0.75 : 0.42) * (0.72 + 0.28 * Math.sin(time * 0.002 + index));
    const size = near ? 1.5 : 0.95;
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;

  if (view.planets) {
    visitDepth(view, 0.13, 760, 240, (index, y) => {
      const body = far[Math.abs(index) % far.length], side = index % 2 === 0 ? 1 : -1;
      drawBody(ctx, body, width * (0.5 + side * (0.24 + dice(index, 3) * 0.2)) + slide(0.13), y, 0.86 + dice(index, 4) * 0.3, 0, 0.92);
    });
    visitDepth(view, 0.29, bodies[0].size > 200 ? 520 : 640, 200, (index, y) => {
      const body = bodies[wrap(index, bodies.length)], side = index % 2 === 0 ? -1 : 1;
      const turn = body.spin * time * (index % 2 ? 1 : -1) + body.sway * Math.sin(time * 0.0006 + index);
      drawBody(ctx, body, width * (0.5 + side * (0.2 + dice(index, 5) * 0.24)) + slide(0.29), y, 0.84 + dice(index, 6) * 0.34, turn, 0.94);
    });
  }

  // Loose rock, by the sides: the centre belongs to the fight. One tinted sheet for all of it.
  const stone = getTintedCell("ascentRocks", [0, 0, ROCK * 3, ROCK * 3], tint, 1, "multiply");
  visitDepth(view, 0.62, lite ? 210 : 118, 90, (index, y) => {
    const cell = rocks[Math.floor(dice(index, 7) * rocks.length)];
    if (!stone) return;
    const size = 20 + dice(index, 8) ** 3 * 92, side = dice(index, 9) < 0.5 ? 0 : 1;
    const x = width * (side + (side ? -1 : 1) * dice(index, 10) * 0.2) + slide(0.62) * 0.6;
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.translate(x, y);
    ctx.rotate(dice(index, 11) * TURN + time * 0.00016 * (dice(index, 12) - 0.5) * 2);
    ctx.drawImage(stone, cell % 3 * ROCK, Math.floor(cell / 3) * ROCK, ROCK, ROCK, -size / 2, -size / 2, size, size);
    ctx.restore();
  });
  if (!lite) {
    visitDepth(view, 0.8, 560, 260, (index, y) => {
      drawNebula(ctx, index % 2 ? "loose" : "torn", wisp[wrap(index, 2)], width * dice(index, 13), y, 340 + dice(index, 14) * 220, dice(index, 15) * TURN, 0.16);
    });
  }

  // Dust: points while cruising, lines when the pace grows.
  ctx.strokeStyle = dust;
  ctx.lineCap = "round";
  for (const [depth, count, wide, alpha] of [[0.95, lite ? 10 : 20, 0.9, 0.3], [1.7, lite ? 6 : 13, 1.3, 0.38]] as const) {
    const long = depth * (1.5 + pace * 5 + Math.max(0, pace - 1.4) ** 1.5 * 16);
    ctx.lineWidth = wide;
    ctx.globalAlpha = alpha * Math.min(1.7, 0.7 + pace * 0.3);
    ctx.beginPath();
    for (let index = 0; index < count; index += 1) {
      const x = wrap(dice(index, depth) * width * 1.4 + slide(depth), width * 1.4) - width * 0.2;
      const y = wrap(dice(index, depth + 1) * (height + 160) + climbed * depth, height + 160) - 80;
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - long);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const veil = getShade(view.danger ? "46,4,18" : shade, view.thumbs / height);
  if (veil) ctx.drawImage(veil, 0, 0, width, height);
  if (view.danger) drawGlow(ctx, width / 2, -40, width * 0.9, "#ff3b5c", 0.16 + 0.05 * Math.sin(time * 0.003));
  ctx.restore();
  return true;
};

/** Runs once if the sky never comes, so nobody waits for it. */
export const whenAscentFails = (place: AscentPlace, act: () => void): void => orElse(skyOf(place), act);

const FACE = "Inter, system-ui, sans-serif";
/** The way of this sector, on the left edge: where the climb is and what waits at the end of it. */
export const drawClimbGauge = (
  ctx: CanvasRenderingContext2D, gauge: { top: number; bottom: number; share: number; sector: number; bossNext: boolean; time: number },
): void => {
  const { top, bottom, share, sector, bossNext, time } = gauge, x = 15, at = bottom + (top - bottom) * share;
  if (bottom - top < 90) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "rgba(200, 216, 255, 0.26)";
  ctx.beginPath();
  ctx.moveTo(x, bottom);
  ctx.lineTo(x, top);
  ctx.stroke();
  const trail = ctx.createLinearGradient(0, bottom, 0, at);
  trail.addColorStop(0, "rgba(255, 209, 102, 0.1)");
  trail.addColorStop(1, "rgba(255, 209, 102, 0.95)");
  ctx.strokeStyle = trail;
  ctx.beginPath();
  ctx.moveTo(x, bottom);
  ctx.lineTo(x, at);
  ctx.stroke();
  drawGlow(ctx, x, at, 13 + Math.sin(time * 0.005) * 1.5, "#ffd166", 0.8);
  ctx.fillStyle = "#fff6d8";
  ctx.beginPath();
  ctx.moveTo(x, at - 6);
  ctx.lineTo(x + 4.6, at + 4.4);
  ctx.lineTo(x, at + 1.8);
  ctx.lineTo(x - 4.6, at + 4.4);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(3, 5, 20, 0.8)";
  ctx.font = `800 11px ${FACE}`;
  if (bossNext) {
    drawGlow(ctx, x, top - 9, 15, "#ff5a7a", 0.7 + 0.2 * Math.sin(time * 0.004));
    ctx.fillStyle = "#ffb3c1";
    ctx.beginPath();
    ctx.moveTo(x, top - 15); ctx.lineTo(x + 5, top - 9); ctx.lineTo(x, top - 3); ctx.lineTo(x - 5, top - 9);
    ctx.fill();
  } else {
    ctx.strokeText(String(sector + 1), x, top - 7);
    ctx.fillStyle = "#dfe8ff";
    ctx.fillText(String(sector + 1), x, top - 7);
  }
  ctx.restore();
};
