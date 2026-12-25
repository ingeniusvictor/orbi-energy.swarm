import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { drawGlow, getForgedArt } from "./forgedArt";
import {
  GASES, gasStrength, SPACE_CELL, SPACE_CELLS, SPACE_COLS, SPACE_EVENT_MS, SPACE_ROWS, type Gas, type LivingSpace, type SpaceEvent,
} from "./livingSpace";
import { writeSwarmNotice } from "./swarmAnatomyArt";

const TURN = Math.PI * 2;
/** Each square of public/assets/forged/living.webp repeats without a seam. */
const CLOTH = 384, WOVEN = 288;
const CLOTH_AT: Readonly<Record<Gas, readonly [number, number]>> = { MIST: [0, 0], FROST: [WOVEN, 0], FIRE: [0, WOVEN], CHARGE: [WOVEN, WOVEN] };
/** How the gas drifts, in world units per second. Ice stays. */
const FLOW: Readonly<Record<Gas, readonly [number, number]>> = { MIST: [9, -4], FROST: [0, 0], FIRE: [5, -34], CHARGE: [-26, 12] };
const THICK: Readonly<Record<Gas, number>> = { MIST: 0.8, FROST: 0.92, FIRE: 0.88, CHARGE: 0.95 };

interface Layer { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }
interface Studio {
  scale: number;
  mask: Layer; soft: Layer; sheet: Layer;
  pixels: ImageData;
  cloth: Partial<Record<Gas, CanvasPattern>>;
  painted: number;
  /** Where there is gas, in cells: nothing else of the sheet is worth copying to the screen. */
  left: number; top: number; right: number; bottom: number;
}
let studio: Studio | null = null;
const layer = (width: number, height: number): Layer | null => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  return ctx && { canvas, ctx };
};
const openStudio = (scale: number): Studio | null => {
  if (studio?.scale === scale && studio.mask.canvas.width === SPACE_COLS) return studio;
  if (typeof document === "undefined") return null;
  const width = WORLD_WIDTH * scale, height = WORLD_HEIGHT * scale;
  const mask = layer(SPACE_COLS, SPACE_ROWS), soft = layer(width, height), sheet = layer(width, height);
  if (!mask || !soft || !sheet) return null;
  studio = { scale, mask, soft, sheet, pixels: mask.ctx.createImageData(SPACE_COLS, SPACE_ROWS), cloth: {}, painted: -1, left: 0, top: 0, right: 0, bottom: 0 };
  return studio;
};
const clothOf = (room: Studio, gas: Gas): CanvasPattern | null => {
  const known = room.cloth[gas];
  if (known) return known;
  const art = getForgedArt("living"), piece = art && layer(CLOTH, CLOTH);
  if (!art || !piece) return null;
  const [x, y] = CLOTH_AT[gas];
  piece.ctx.drawImage(art, x, y, WOVEN, WOVEN, 0, 0, CLOTH, CLOTH);
  const cloth = room.sheet.ctx.createPattern(piece.canvas, "repeat");
  if (cloth) room.cloth[gas] = cloth;
  return cloth;
};

/** Paints the whole sheet again: a mask of 40 × 24 grows into soft borders and lets the cloth show through. */
const paintSheet = (room: Studio, space: LivingSpace, time: number) => {
  const { scale, mask, soft, sheet, pixels } = room;
  sheet.ctx.clearRect(0, 0, sheet.canvas.width, sheet.canvas.height);
  room.left = SPACE_COLS; room.top = SPACE_ROWS; room.right = 0; room.bottom = 0;
  for (let kind = 1; kind < GASES.length; kind += 1) {
    if (space.count[kind] === 0) continue;
    const gas = GASES[kind] as Gas, cloth = clothOf(room, gas);
    if (!cloth) continue;
    let left = SPACE_COLS, right = -1, top = SPACE_ROWS, bottom = -1;
    for (let cell = 0; cell < SPACE_CELLS; cell += 1) {
      const strength = space.kind[cell] === kind ? gasStrength(space, cell) : 0;
      pixels.data[cell * 4 + 3] = strength * 255;
      if (strength === 0) continue;
      const col = cell % SPACE_COLS, row = (cell - col) / SPACE_COLS;
      left = Math.min(left, col); right = Math.max(right, col);
      top = Math.min(top, row); bottom = Math.max(bottom, row);
    }
    if (right < 0) continue;
    mask.ctx.putImageData(pixels, 0, 0);
    left = Math.max(0, left - 1); top = Math.max(0, top - 1);
    const cols = Math.min(SPACE_COLS, right + 2) - left, rows = Math.min(SPACE_ROWS, bottom + 2) - top, unit = SPACE_CELL * scale;
    room.left = Math.min(room.left, left); room.top = Math.min(room.top, top);
    room.right = Math.max(room.right, left + cols); room.bottom = Math.max(room.bottom, top + rows);
    const x = left * unit, y = top * unit, width = cols * unit, height = rows * unit;
    soft.ctx.globalCompositeOperation = "source-over";
    soft.ctx.clearRect(x, y, width, height);
    soft.ctx.imageSmoothingEnabled = true;
    soft.ctx.imageSmoothingQuality = scale > 0.25 ? "high" : "low";
    soft.ctx.drawImage(mask.canvas, left, top, cols, rows, x, y, width, height);
    // Inside the borders and nowhere else.
    soft.ctx.globalCompositeOperation = "source-in";
    const [flowX, flowY] = FLOW[gas], shift = time / 1000 * scale;
    soft.ctx.save();
    soft.ctx.beginPath();
    soft.ctx.rect(x, y, width, height);
    soft.ctx.clip();
    const dx = flowX * shift % CLOTH, dy = flowY * shift % CLOTH;
    soft.ctx.translate(dx, dy);
    soft.ctx.fillStyle = cloth;
    soft.ctx.fillRect(x - dx, y - dy, width, height);
    soft.ctx.restore();
    sheet.ctx.globalAlpha = THICK[gas];
    sheet.ctx.drawImage(soft.canvas, x, y, width, height, x, y, width, height);
    sheet.ctx.globalAlpha = 1;
  }
  pixels.data.fill(0);
};

const centreOf = (cell: number) => ({ x: (cell % SPACE_COLS + 0.5) * SPACE_CELL, y: (Math.floor(cell / SPACE_COLS) + 0.5) * SPACE_CELL });
/** The same place always breaks the same way: nothing flickers. */
const chance = (seed: number) => { const wave = Math.sin(seed * 127.1) * 43_758.5453; return wave - Math.floor(wave); };

const drawEvent = (ctx: CanvasRenderingContext2D, event: SpaceEvent, lite: boolean, calm: boolean) => {
  const { mix, cells, x, y } = event, share = event.ageMs / SPACE_EVENT_MS, fade = 1 - share, quick = 1 - (1 - share) ** 3;
  const every = Math.max(1, Math.ceil(cells.length / (lite ? 10 : 18)));
  ctx.lineCap = "round";
  if (mix.id === "DISCHARGE") {
    // Lightning goes from the first drop to every corner of the mist.
    ctx.globalCompositeOperation = "lighter";
    for (const [width, tone, alpha] of [[11, "#7c5cff", 0.45], [2.6, "#efeaff", 1]] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = tone;
      ctx.globalAlpha = alpha * fade * (calm ? 0.55 : 1);
      ctx.beginPath();
      for (let index = every; index < cells.length; index += every) {
        const to = centreOf(cells[index]), from = index < every * 5 ? { x, y } : centreOf(cells[Math.floor(index * 0.45)]);
        ctx.moveTo(from.x, from.y);
        for (let part = 1; part < 4; part += 1) {
          ctx.lineTo(from.x + (to.x - from.x) * part / 4 + (chance(index * 7 + part) - 0.5) * 26,
            from.y + (to.y - from.y) * part / 4 + (chance(index * 11 + part) - 0.5) * 26);
        }
        ctx.lineTo(to.x, to.y);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    return;
  }
  if (mix.id === "SHATTER") {
    ctx.fillStyle = "#f2fdff";
    for (let index = 0; index < cells.length; index += every) {
      const at = centreOf(cells[index]);
      for (let piece = 0; piece < 3; piece += 1) {
        const turn = chance(index * 5 + piece) * TURN, far = quick * (26 + 46 * chance(index * 3 + piece));
        ctx.save();
        ctx.translate(at.x + Math.cos(turn) * far, at.y + Math.sin(turn) * far);
        ctx.rotate(turn + share * 3);
        ctx.globalAlpha = 0.9 * fade;
        ctx.beginPath();
        ctx.moveTo(11, 0); ctx.lineTo(-4, 3.4); ctx.lineTo(-7, -2.6);
        ctx.fill();
        ctx.restore();
      }
    }
    return;
  }
  const grow = mix.id === "BLAST" ? 1.5 : 0.9;
  for (let index = 0; index < cells.length; index += every) {
    const at = centreOf(cells[index]);
    drawGlow(ctx, at.x, at.y, (34 + 46 * quick) * grow, mix.color, (mix.id === "BLAST" ? 0.75 : 0.42) * fade * (calm ? 0.5 : 1));
  }
};

/** Under everything that fights: what happened here a moment ago. */
export const drawLivingSpace = (
  ctx: CanvasRenderingContext2D, space: LivingSpace, view: { left: number; top: number; right: number; bottom: number },
  time: number, lite: boolean, calm: boolean,
): void => {
  const some = space.count[0] < SPACE_CELLS;
  if (some) {
    const room = openStudio(lite ? 0.25 : 0.5);
    if (room) {
      // Modest machines repaint every other tick: the gas is slow and nobody can tell.
      if (room.painted < 0 || space.version < room.painted || space.version - room.painted >= (lite ? 2 : 1)) { paintSheet(room, space, time); room.painted = space.version; }
      const { scale, sheet } = room;
      const left = Math.max(room.left * SPACE_CELL, view.left), top = Math.max(room.top * SPACE_CELL, view.top);
      const right = Math.min(room.right * SPACE_CELL, view.right), bottom = Math.min(room.bottom * SPACE_CELL, view.bottom);
      if (right > left && bottom > top) {
        ctx.save();
        if (!lite) ctx.globalCompositeOperation = "screen";
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sheet.canvas, left * scale, top * scale, (right - left) * scale, (bottom - top) * scale, left, top, right - left, bottom - top);
        ctx.restore();
      }
    }
  }
  if (space.recent.length === 0) return;
  ctx.save();
  for (const event of space.recent) drawEvent(ctx, event, lite, calm);
  ctx.restore();
};

export const SPACE_NOTICE_MS = 5_600;
export const drawSpaceNotice = (
  ctx: CanvasRenderingContext2D, view: { left: number; top: number; right: number; bottom: number },
  language: "es" | "en", compact: boolean, ageMs: number,
): void => writeSwarmNotice(ctx, view, compact, ageMs, SPACE_NOTICE_MS,
  language === "es" ? "El espacio guarda lo que lanzas" : "Space keeps what you throw",
  language === "es" ? "Bruma, escarcha, fuego y carga quedan un momento. Golpéalos con otra energía"
    : "Mist, frost, fire and charge stay for a moment. Hit them with another energy", "#a9dcff");
