import { figureOf } from "./closeUp";
import { drawGlow, getForgedArt } from "./forgedArt";
import { GUARD_REACH, HEARTS, LIFE_CELL, type Heart, type SymbiaState } from "./symbia";
import { nextNest, nearestIsland, seaLevel, VENT_REACH, type TideState } from "./tide";
import type { Enemy } from "./types";
import type { Point } from "./wild";

/** ES-29 — how MAREA and SIMBIA look: a sea that covers and uncovers, and a ground that is alive. */
const TURN = Math.PI * 2;
/** x, y, side in each picture. The places are a contract with art/blender/pack_realms.py. */
export const TIDE_CELLS = {
  island0: [0, 0, 400], island1: [400, 0, 400], island2: [0, 400, 400], island3: [400, 400, 400], TIDE_UNDERTOW: [800, 0, 512],
  TIDE_PINCER: [1312, 0, 288], TIDE_REMORA: [1312, 288, 288], TIDE_NEST: [800, 512, 288], wreck: [1088, 576, 224], wreckOpen: [1312, 576, 224],
} as const satisfies Record<string, readonly [number, number, number]>;
export const SYMBIA_CELLS = {
  motherSick: [0, 0, 416], motherWell: [416, 0, 416], motherBroken: [832, 0, 416], SYMBIA_TIZON: [1248, 0, 480],
  heartSick: [0, 416, 320], heartWell: [320, 416, 320], heartBroken: [640, 416, 320], calm: [960, 480, 240], SYMBIA_SPROUT: [1200, 480, 240], SYMBIA_BLIGHT: [1440, 480, 240],
  flora0: [0, 736, 208], flora1: [208, 736, 208], flora2: [416, 736, 208], flora3: [624, 736, 208],
} as const satisfies Record<string, readonly [number, number, number]>;
type TidePiece = keyof typeof TIDE_CELLS;
type SymbiaPiece = keyof typeof SYMBIA_CELLS;
interface Box { left: number; top: number; right: number; bottom: number }

const stamp = (ctx: CanvasRenderingContext2D, art: "realmTide" | "realmSymbia", [cx, cy, cell]: readonly [number, number, number], x: number, y: number, side: number, alpha = 1, turn = 0): boolean => {
  const atlas = getForgedArt(art);
  if (!atlas || alpha <= 0) return Boolean(atlas);
  ctx.save();
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.drawImage(atlas, cx, cy, cell, cell, -side / 2, -side / 2, side, side);
  ctx.restore();
  return true;
};
const tidePiece = (ctx: CanvasRenderingContext2D, id: TidePiece, x: number, y: number, side: number, alpha = 1, turn = 0) => stamp(ctx, "realmTide", TIDE_CELLS[id], x, y, side, alpha, turn);
const symbiaPiece = (ctx: CanvasRenderingContext2D, id: SymbiaPiece, x: number, y: number, side: number, alpha = 1, turn = 0) => stamp(ctx, "realmSymbia", SYMBIA_CELLS[id], x, y, side, alpha, turn);
const seen = (view: Box, { x, y }: Point, r: number): boolean => x > view.left - r && x < view.right + r && y > view.top - r && y < view.bottom + r;

let water: { art: HTMLImageElement; pattern: CanvasPattern } | null = null;
/** The sea is one tile repeated: it costs the same with the tide in or half way. */
const pourSea = (ctx: CanvasRenderingContext2D, view: Box, level: number, current: number, time: number, lite: boolean): void => {
  const art = getForgedArt("realmSea"), wide = view.right - view.left, high = view.bottom - view.top;
  if (!art) { ctx.globalAlpha = level * 0.7; ctx.fillStyle = "#124f9c"; ctx.fillRect(view.left, view.top, wide, high); ctx.globalAlpha = 1; return; }
  if (water?.art !== art) { const pattern = ctx.createPattern(art, "repeat"); if (!pattern) return; water = { art, pattern }; }
  const sheet = (scale: number, pace: number, alpha: number): void => {
    const side = 512 * scale, x = Math.cos(current) * time * pace % side, y = Math.sin(current) * time * pace % side;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = water!.pattern;
    ctx.fillRect((view.left - x) / scale, (view.top - y) / scale, wide / scale, high / scale);
    ctx.restore();
  };
  sheet(1, 0.016, level);
  // A second one, larger and slower, so the net of light never repeats.
  if (!lite) sheet(1.7, -0.007, level * 0.42);
};
export const drawTideGround = (ctx: CanvasRenderingContext2D, tide: TideState, view: Box, time: number, lite: boolean): void => {
  const level = seaLevel(tide), dry = 1 - level;
  // First what lies on the bed. The sea is poured over it, and the islands come out of the sea.
  for (const nest of tide.nests) {
    if (!seen(view, nest, 120)) continue;
    if (nest.broken) {
      const t = Math.min(1, nest.ageMs / 900);
      for (let shard = 0; shard < 8; shard += 1) {
        const angle = shard * 0.79 + nest.x, out = 14 + t * (24 + shard % 3 * 12);
        ctx.globalAlpha = 0.55 * (1 - t * 0.35);
        ctx.fillStyle = shard % 2 ? "#ff8a6d" : "#38577f";
        ctx.beginPath(); ctx.ellipse(nest.x + Math.cos(angle) * out, nest.y + Math.sin(angle) * out, 8 - shard % 3 * 2, 4, angle, 0, TURN); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (!nest.up) tidePiece(ctx, "TIDE_NEST", nest.x, nest.y, 128, 0.62);
  }
  for (const wreck of tide.wrecks) if (seen(view, wreck, 90)) {
    if (!wreck.open && dry > 0.4) drawGlow(ctx, wreck.x, wreck.y, 74 + 6 * Math.sin(time * 0.003 + wreck.x), "#ffd98a", 0.34 * dry);
    if (!tidePiece(ctx, wreck.open ? "wreckOpen" : "wreck", wreck.x, wreck.y, 112, wreck.open ? 0.85 : 1)) { ctx.fillStyle = "#c9d6ee"; ctx.beginPath(); ctx.arc(wreck.x, wreck.y, 22, 0, TURN); ctx.fill(); }
  }
  for (const vent of tide.vents) if (seen(view, vent, 110)) {
    const burns = vent.stage === "BURN", warm = vent.stage === "IDLE" ? 0.16 : 0.75;
    // A crack in the bed. Wet, it only smokes.
    ctx.fillStyle = "rgba(6,10,28,0.72)";
    ctx.beginPath(); ctx.ellipse(vent.x, vent.y, 30, 21, 0.4, 0, TURN); ctx.fill();
    if (dry > 0.05) {
      drawGlow(ctx, vent.x, vent.y, burns ? 120 : 44, "#ff7a2f", (burns ? 0.95 : warm) * dry);
      ctx.strokeStyle = `rgba(255,${burns ? 214 : 138},${burns ? 140 : 66},${(warm + 0.2) * dry})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(vent.x - 20, vent.y - 7); ctx.lineTo(vent.x - 5, vent.y + 3); ctx.lineTo(vent.x + 4, vent.y - 5); ctx.lineTo(vent.x + 21, vent.y + 8); ctx.stroke();
      if (burns) {
        // Plasma that jumps out of the crack: beads of light that rise, cool and go out.
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let bead = 0; bead < (lite ? 9 : 22); bead += 1) {
          const t = ((620 - vent.leftMs) / 620 * 1.5 + bead * 0.381) % 1, a = bead * 2.4, out = VENT_REACH * (0.2 + 0.75 * t) * (0.5 + bead % 5 * 0.125);
          drawGlow(ctx, vent.x + Math.cos(a) * out, vent.y + Math.sin(a) * out * 0.8 - Math.sin(t * Math.PI) * 26, 26 * (1 - t * 0.6), t < 0.25 ? "#fff0b8" : t < 0.6 ? "#ffb347" : "#ff5a1f", (1 - t) * 0.95);
        }
        ctx.restore();
      }
    }
  }
  if (level > 0.01) pourSea(ctx, view, level, tide.current, time, lite);
  const born = Math.min(1, tide.stage > 1 ? tide.ageMs / 900 : 1);
  for (const island of tide.islands) {
    if (!seen(view, island, island.r * 1.5)) continue;
    const rise = 1 - (1 - born) ** 3;
    if (level > 0.02) {
      // The front of the wave: it closes on the shore as the sea rises, and stays as foam.
      const reach = island.r * 1.02 + (1 - level) * 150;
      ctx.strokeStyle = "#d6f6ff";
      for (let ring = 0; ring < (lite ? 1 : 3); ring += 1) {
        ctx.globalAlpha = Math.min(1, level * 1.6) * (0.55 - ring * 0.16);
        ctx.lineWidth = 5 - ring * 1.3;
        ctx.beginPath(); ctx.arc(island.x, island.y, reach + ring * 13 + 4 * Math.sin(time * 0.0021 + ring * 1.7 + island.x), 0, TURN); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (!tidePiece(ctx, `island${island.look}` as TidePiece, island.x, island.y, island.r * 2.42 * rise)) {
      ctx.fillStyle = "#b9c5e4";
      ctx.beginPath(); ctx.arc(island.x, island.y, island.r * rise, 0, TURN); ctx.fill();
    }
  }
  // Where the current goes: streaks that travel with it.
  if (level > 0.5 && !lite) {
    ctx.save();
    ctx.strokeStyle = "#e6fbff";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (let streak = 0; streak < 16; streak += 1) {
      const t = (time * 0.00022 + streak * 0.137) % 1, wide = view.right - view.left, high = view.bottom - view.top;
      const x = view.left + ((streak * 0.618) % 1) * wide + Math.cos(tide.current) * (t - 0.5) * 150, y = view.top + ((streak * 0.382 + 0.1) % 1) * high + Math.sin(tide.current) * (t - 0.5) * 150;
      if (gapToLand(tide, x, y) < 14) continue;
      ctx.globalAlpha = 0.34 * Math.sin(t * Math.PI) * level;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(tide.current) * 30, y + Math.sin(tide.current) * 30); ctx.stroke();
    }
    ctx.restore();
  }
};
const gapToLand = (tide: TideState, x: number, y: number): number => { const land = nearestIsland(tide, { x, y }); return Math.hypot(land.x - x, land.y - y) - land.r; };

const heartSide = ({ mother }: Heart): number => mother ? 268 : 176;
/** The roots that join every heart to the Mother say how each one is, from anywhere. */
const drawRoots = (ctx: CanvasRenderingContext2D, state: SymbiaState, time: number, lite: boolean): void => {
  const mother = state.hearts[HEARTS - 1];
  ctx.save();
  ctx.lineCap = "round";
  for (const [index, heart] of state.hearts.entries()) {
    if (heart.mother) continue;
    const dx = heart.x - mother.x, dy = heart.y - mother.y, bend = (index % 2 ? 1 : -1) * 0.2, cx = mother.x + dx / 2 - dy * bend, cy = mother.y + dy / 2 + dx * bend;
    const path = () => { ctx.beginPath(); ctx.moveTo(mother.x, mother.y); ctx.quadraticCurveTo(cx, cy, heart.x, heart.y); ctx.stroke(); };
    const well = heart.state === "HEALED", gone = heart.state === "BROKEN";
    ctx.strokeStyle = gone ? "rgba(58,54,76,0.7)" : well ? "rgba(54,140,92,0.85)" : "rgba(74,44,96,0.8)";
    ctx.lineWidth = 13;
    path();
    ctx.strokeStyle = gone ? "rgba(96,92,118,0.5)" : well ? "rgba(170,255,190,0.8)" : "rgba(190,120,230,0.42)";
    ctx.lineWidth = 3;
    if (gone) ctx.setLineDash([10, 16]);
    path();
    ctx.setLineDash([]);
    if (gone || !well) continue;
    // What is well sends light to the Mother.
    for (let drop = 0; drop < (lite ? 2 : 4); drop += 1) {
      const t = 1 - (time * 0.00026 + drop / (lite ? 2 : 4)) % 1, u = 1 - t;
      drawGlow(ctx, u * u * mother.x + 2 * u * t * cx + t * t * heart.x, u * u * mother.y + 2 * u * t * cy + t * t * heart.y, 17, "#ffe08a", 0.9);
    }
  }
  ctx.restore();
};
/** One piece of living ground: a glow, and what grows on it. */
const growCell = (ctx: CanvasRenderingContext2D, how: number, cell: number, cols: number, lite: boolean): void => {
  if (how < 0.2) return;
  // The same number always gives the same plant, and no two neighbours are alike.
  const seed = Math.imul(cell + 11, 2_654_435_761) >>> 0, look = seed % 13, x = (cell % cols + 0.5) * LIFE_CELL + (seed >>> 5) % 75 - 37, y = (Math.floor(cell / cols) + 0.5) * LIFE_CELL + (seed >>> 13) % 75 - 37;
  if (!lite) drawGlow(ctx, x, y, 78, "#1f8f63", how * 0.2);
  if (look > 9) return;
  // Flowers only where nobody has fought for a long while.
  const kind: SymbiaPiece = look === 0 && how > 0.75 ? "flora1" : look < 5 ? "flora2" : look < 8 ? "flora0" : "flora3", grown = 0.7 + (seed >>> 21) % 8 * 0.1;
  symbiaPiece(ctx, kind, x, y, (34 + how * 58) * grown, (how - 0.14) * 0.8, seed % 6);
};
const CHUNK = 4;
interface Meadow { state: SymbiaState; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; scale: number; art: boolean; marks: number[]; next: number }
let meadow: Meadow | null = null;
/** The ground changes slowly, so it is painted once and only the pieces that grew or burnt are painted again, a few at a time. */
const keepMeadow = (state: SymbiaState, lite: boolean): HTMLCanvasElement | null => {
  const { life, cols, rows } = state, scale = lite ? 0.5 : 0.8, art = getForgedArt("realmSymbia") !== null, wide = Math.ceil(cols / CHUNK), all = wide * Math.ceil(rows / CHUNK);
  let looks = 2;
  if (!meadow || meadow.state !== state || meadow.scale !== scale || meadow.art !== art) {
    const canvas = meadow?.canvas ?? document.createElement("canvas");
    canvas.width = cols * LIFE_CELL * scale;
    canvas.height = rows * LIFE_CELL * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    meadow = { state, canvas, ctx, scale, art, marks: Array.from({ length: all }, () => -1), next: 0 };
    looks = all;
  }
  const { ctx, marks } = meadow;
  for (; looks > 0; looks -= 1) {
    const chunk = meadow.next, col = chunk % wide * CHUNK, row = Math.floor(chunk / wide) * CHUNK, cells: number[] = [];
    meadow.next = (chunk + 1) % all;
    let mark = 7;
    for (let y = Math.max(0, row - 1); y < Math.min(rows, row + CHUNK + 1); y += 1) for (let x = Math.max(0, col - 1); x < Math.min(cols, col + CHUNK + 1); x += 1) {
      cells.push(y * cols + x);
      mark = Math.imul(mark, 31) + Math.round(life[y * cols + x] * 10) | 0;
    }
    if (marks[chunk] === mark) continue;
    marks[chunk] = mark;
    const side = CHUNK * LIFE_CELL, left = col * LIFE_CELL, top = row * LIFE_CELL;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.beginPath(); ctx.rect(left, top, side, side); ctx.clip();
    ctx.clearRect(left, top, side, side);
    for (const cell of cells) growCell(ctx, life[cell], cell, cols, lite);
    ctx.restore();
  }
  return meadow.canvas;
};
export const drawSymbiaGround = (ctx: CanvasRenderingContext2D, state: SymbiaState, view: Box, time: number, lite: boolean): void => {
  const { hearts, sprouts, cols, rows } = state, ground = keepMeadow(state, lite);
  if (ground) {
    const scale = ground.width / (cols * LIFE_CELL), left = Math.max(0, view.left), top = Math.max(0, view.top);
    const wide = Math.min(cols * LIFE_CELL, view.right) - left, high = Math.min(rows * LIFE_CELL, view.bottom) - top;
    if (wide > 0 && high > 0) ctx.drawImage(ground, left * scale, top * scale, wide * scale, high * scale, left, top, wide, high);
  }
  drawRoots(ctx, state, time, lite);
  for (const heart of hearts) {
    if (!seen(view, heart, 180)) continue;
    const beat = 1 + 0.035 * Math.sin(time * (heart.state === "HEALED" ? 0.0042 : 0.0026) + heart.x), side = heartSide(heart);
    if (heart.state === "HEALED") drawGlow(ctx, heart.x, heart.y, side * 0.95, "#ff9fb4", 0.42);
    // A sick heart in the open is somebody the swarm can hit: it is drawn with the rest of them.
    if (heart.state === "SICK" && heart.foe) continue;
    const kind = heart.state === "HEALED" ? "Well" : heart.state === "BROKEN" ? "Broken" : "Sick";
    if (heart.state === "SICK" && heart.guarded) drawGlow(ctx, heart.x, heart.y, side * (0.6 + 0.4 * heart.progress), "#ffd98a", 0.3 + 0.4 * heart.progress);
    if (!symbiaPiece(ctx, `${heart.mother ? "mother" : "heart"}${kind}`, heart.x, heart.y, side * (heart.state === "BROKEN" ? 1 : beat), heart.open || heart.state !== "SICK" ? 1 : 0.5)) {
      ctx.fillStyle = heart.state === "HEALED" ? "#ff9fb4" : heart.state === "BROKEN" ? "#4c4660" : "#7a3f88";
      ctx.beginPath(); ctx.arc(heart.x, heart.y, side * 0.2, 0, TURN); ctx.fill();
    }
    // Healing shows: the healthy heart comes through the sick one.
    if (heart.state === "SICK" && heart.progress > 0) symbiaPiece(ctx, heart.mother ? "motherWell" : "heartWell", heart.x, heart.y, side * beat, heart.progress * 0.9);
  }
  for (const one of sprouts) {
    if (!seen(view, one, 40)) continue;
    const pop = Math.min(1, one.ageMs / 400), side = 62 * figureOf("foe") * pop;
    drawGlow(ctx, one.x, one.y, 32, "#7dffb0", 0.42);
    if (!symbiaPiece(ctx, "calm", one.x, one.y + Math.sin(time * 0.005 + one.id) * 3, side, 1, Math.atan2(one.vy, one.vx))) { ctx.fillStyle = "#8ff0a4"; ctx.beginPath(); ctx.arc(one.x, one.y, 10, 0, TURN); ctx.fill(); }
  }
};

/** Bodies that their own world moves. The size on screen, in times of the body that collides. */
const FIGURES: Readonly<Record<string, { art: "tide" | "symbia"; piece: string; half: number; glow: string }>> = {
  TIDE_PINCER: { art: "tide", piece: "TIDE_PINCER", half: 2.2, glow: "#4fb4ff" }, TIDE_REMORA: { art: "tide", piece: "TIDE_REMORA", half: 2.4, glow: "#63d2ff" },
  TIDE_NEST: { art: "tide", piece: "TIDE_NEST", half: 2.1, glow: "#4fc4ff" }, TIDE_UNDERTOW: { art: "tide", piece: "TIDE_UNDERTOW", half: 2.0, glow: "#3fa8ff" },
  SYMBIA_HEART: { art: "symbia", piece: "heartSick", half: 2.55, glow: "#b46bff" }, SYMBIA_MOTHER: { art: "symbia", piece: "motherSick", half: 2.3, glow: "#b46bff" },
  SYMBIA_SPROUT: { art: "symbia", piece: "SYMBIA_SPROUT", half: 2.3, glow: "#ff6b6b" }, SYMBIA_BLIGHT: { art: "symbia", piece: "SYMBIA_BLIGHT", half: 2.3, glow: "#a5e03a" },
  SYMBIA_TIZON: { art: "symbia", piece: "SYMBIA_TIZON", half: 2.0, glow: "#a5e03a" },
};
export const isWild = (type: string): boolean => type in FIGURES;
/** At the current origin, looking where it goes. */
export const drawWild = (ctx: CanvasRenderingContext2D, foe: Enemy, time: number): boolean => {
  const { art, piece, half, glow } = FIGURES[foe.type], mind = foe.wild, rooted = mind?.mind === "ROOT", great = foe.type === "TIDE_UNDERTOW" || foe.type === "SYMBIA_TIZON";
  const size = foe.size * (rooted ? 1 : figureOf(great ? "boss" : "foe")), open = (mind?.guard ?? 1) > 1.4;
  const heading = rooted ? 0 : foe.type === "SYMBIA_TIZON" ? time * (mind?.mind === "LUNGE" ? 0.016 : 0.0004) : mind?.mind === "AIM" || mind?.mind === "LUNGE" ? mind.angle : Math.atan2(foe.vy || 0, foe.vx || 1);
  drawGlow(ctx, 0, 0, size * (great ? 2.3 : 1.8), open ? "#8affc1" : mind?.mind === "AIM" ? "#ff9f8a" : glow, great ? 0.5 : 0.36);
  ctx.save();
  ctx.shadowBlur = 0;
  if (mind?.mind === "AIM") ctx.translate(Math.sin(time * 0.09) * 2.4, Math.cos(time * 0.11) * 2.4);
  ctx.rotate(heading);
  // Fins that beat, a shell that closes, a heart that still tries.
  if (mind?.mind === "SHELL") { ctx.scale(0.84, 0.84); ctx.globalAlpha *= 0.72; }
  else if (rooted) { const beat = 1 + 0.03 * Math.sin(time * 0.0032 + foe.x); ctx.scale(beat, beat); }
  else if (foe.type === "TIDE_REMORA" || foe.type === "TIDE_UNDERTOW") ctx.scale(1, 1 + (mind?.mind === "GROUND" ? 0.03 : 0.09) * Math.sin(time * (mind?.mind === "LUNGE" ? 0.024 : 0.006) + foe.x));
  const side = size * half * 2, drawn = art === "tide" ? tidePiece(ctx, piece as TidePiece, 0, 0, side) : symbiaPiece(ctx, piece as SymbiaPiece, 0, 0, side);
  if (!drawn) { ctx.fillStyle = foe.color; ctx.beginPath(); ctx.ellipse(0, 0, size, size * 0.72, 0, 0, TURN); ctx.fill(); }
  ctx.restore();
  if (open && !rooted) {
    ctx.strokeStyle = "#8affc1";
    ctx.lineWidth = great ? 3 : 2;
    ctx.globalAlpha = 0.6 + 0.35 * Math.sin(time * 0.012);
    ctx.beginPath(); ctx.arc(0, 0, size * 1.25, 0, TURN); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  return true;
};

/** What each world points to from the edge of the picture. */
export const tideGoals = (tide: TideState, pilot: Point): (Point & { color: string })[] => {
  const level = seaLevel(tide), nest = nextNest(tide, pilot), land = nearestIsland(tide, pilot), goals: (Point & { color: string })[] = [];
  if (tide.phase === "RISING" || level > 0.45) goals.push({ x: land.x, y: land.y, color: "#ffd166" });
  if (nest) goals.push({ x: nest.x, y: nest.y, color: "#ff9f8a" });
  return goals;
};
export const symbiaGoals = (state: SymbiaState, pilot: Point): (Point & { color: string })[] => {
  const sick = state.hearts.filter((heart) => heart.open && heart.state === "SICK"), cared = sick.find(({ guarded }) => guarded);
  const next = cared ?? sick.sort((a, b) => Math.hypot(a.x - pilot.x, a.y - pilot.y) - Math.hypot(b.x - pilot.x, b.y - pilot.y))[0];
  return next ? [{ x: next.x, y: next.y, color: next.gnawed ? "#ff8a7a" : cared ? "#ffd98a" : "#d79bff" }] : [];
};
/** How far each heart is, around itself. */
export const drawHeartRings = (ctx: CanvasRenderingContext2D, state: SymbiaState, pilot: Point, time: number, ringed: (x: number, y: number, r: number, share: number, color: string, width: number) => void): void => {
  for (const heart of state.hearts) {
    if (!heart.open || heart.state !== "SICK") continue;
    const r = heart.mother ? 122 : 84;
    if (heart.guarded || heart.progress > 0) ringed(heart.x, heart.y, r, heart.progress, heart.gnawed ? "#ff8a7a" : "#ffe08a", 5);
    else if (Math.hypot(heart.x - pilot.x, heart.y - pilot.y) < 330) {
      // Where an ORBI has to be left for it to heal.
      ctx.globalAlpha = 0.4 + 0.2 * Math.sin(time * 0.004);
      ctx.strokeStyle = "#ffe08a";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 10]);
      ctx.beginPath(); ctx.arc(heart.x, heart.y, GUARD_REACH, 0, TURN); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
};
