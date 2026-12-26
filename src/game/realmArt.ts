import { CORE_REACH, darkness, type NightState } from "./centralNight";
import { figureOf } from "./closeUp";
import { drawGlow, getForgedArt } from "./forgedArt";
import type { BackdropView } from "./forgedWorlds";
import { drawHeartRings, drawSymbiaGround, drawTideGround, symbiaGoals, tideGoals } from "./livingArt";
import { GATE_REACH, GONG_REACH, nulaLamps, SONG_MS, VOICE_REACH, type Lamp, type NulaState, type Point } from "./nula";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import { realmShade, REALMS, type RealmRun } from "./realm";
import type { Enemy } from "./types";

/** ES-28 — how the realms look: their skies, their dark, what stands in them and what can be heard. */
const TURN = Math.PI * 2, FACE = "Inter, system-ui, sans-serif";
/** x, y, side in each picture. The places are a contract with art/blender/pack_realms.py. */
export const REALM_CELLS = {
  NULA_LISTENER: [0, 0, 512], NULA_MURMUR: [512, 0, 320], NULA_STALKER: [512, 320, 320],
  central: [0, 0, 448], voiceOff: [448, 0, 288], voiceOn: [736, 0, 288], gong: [448, 288, 288], umbral: [736, 288, 288],
} as const satisfies Record<string, readonly [number, number, number]>;
export type RealmPiece = keyof typeof REALM_CELLS;
export interface View { left: number; top: number; right: number; bottom: number }

const piece = (ctx: CanvasRenderingContext2D, id: RealmPiece, x: number, y: number, side: number, alpha = 1, turn = 0): boolean => {
  const atlas = getForgedArt(id.startsWith("NULA") ? "realmFoes" : "realmThings");
  if (!atlas) return false;
  const [cx, cy, cell] = REALM_CELLS[id];
  ctx.save();
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(atlas, cx, cy, cell, cell, -side / 2, -side / 2, side, side);
  ctx.restore();
  return true;
};
const cover = (ctx: CanvasRenderingContext2D, art: HTMLImageElement, width: number, height: number, view: BackdropView): void => {
  const scale = Math.max(width / art.naturalWidth, height / art.naturalHeight) * 1.14, w = art.naturalWidth * scale, h = art.naturalHeight * scale;
  const share = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.5;
  ctx.drawImage(art, -(w - width) * share(view.panX), -(h - height) * share(view.panY), w, h);
};
/** False until its picture has come in: then the quiet space of always is shown. */
export const drawRealmSky = (ctx: CanvasRenderingContext2D, run: RealmRun, width: number, height: number, view: BackdropView): boolean => {
  const sky = getForgedArt(REALMS[run.id].sky);
  if (!sky) return false;
  ctx.save();
  cover(ctx, sky, width, height, view);
  if (run.id === "NIGHT") {
    // The great sun and the planet that covers it: the whole day is told up there.
    const dark = darkness(run.night), short = Math.min(width, height), r = short * 0.13, slide = (view.panX - 0.5) * -60;
    const x = width * 0.76 + slide, y = height * (height > width ? 0.17 : 0.25) - (view.panY - 0.5) * 40, planets = getForgedArt("planets");
    if (dark < 1) {
      drawGlow(ctx, x, y, r * (4.6 - 1.8 * dark), "#ffb454", 0.9 - 0.6 * dark);
      drawGlow(ctx, x, y, r * 2.2, "#fff0c0", 0.95);
      ctx.fillStyle = "#fff6dc";
      ctx.beginPath(); ctx.arc(x, y, r * 0.92, 0, TURN); ctx.fill();
    }
    const leaving = run.night.phase === "DAWN", off = (1 - dark) * r * 3.4, px = x + (leaving ? -off : off), size = r * 2.34;
    if (dark > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, dark * 4);
      if (planets) {
        ctx.beginPath(); ctx.arc(px, y, size * 0.42, 0, TURN); ctx.fillStyle = "#04050f"; ctx.fill();
        ctx.drawImage(planets, 480, 480, 480, 480, px - size / 2, y - size / 2, size, size);
        ctx.globalAlpha *= 0.62;
        ctx.beginPath(); ctx.arc(px, y, size * 0.44, 0, TURN); ctx.fill();
      } else { ctx.fillStyle = "#04050f"; ctx.beginPath(); ctx.arc(px, y, r * 1.02, 0, TURN); ctx.fill(); }
      ctx.restore();
    }
    const crown = Math.max(0, (dark - 0.9) * 10);
    if (crown > 0) {
      // Covered, the sun is still there: a thread of fire around the planet.
      ctx.globalCompositeOperation = "lighter";
      for (let ring = 0; ring < 12; ring += 1) {
        const t = ring / 11;
        ctx.globalAlpha = crown * (ring === 0 ? 0.95 : 0.4 * (1 - t) ** 2.2);
        ctx.strokeStyle = ring === 0 ? "#fff3cf" : t < 0.4 ? "#ffcf80" : "#ff9a3d";
        ctx.lineWidth = r * 0.05;
        ctx.beginPath(); ctx.arc(px, y, size * 0.44 + r * 0.042 * ring, 0, TURN); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      drawGlow(ctx, px + r * 0.72, y - r * 0.72, r * (0.62 + 0.05 * Math.sin(view.time * 0.002)), "#ffe9b8", crown * 0.9);
    }
  }
  ctx.restore();
  return true;
};

const ringed = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, share: number, color: string, width: number): void => {
  ctx.lineWidth = width;
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.arc(x, y, r, 0, TURN); ctx.stroke();
  if (share <= 0) return;
  ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TURN * Math.min(1, share)); ctx.stroke();
};
/** What stands in space, under everybody. */
export const drawRealmGround = (ctx: CanvasRenderingContext2D, run: RealmRun, view: View, time: number, lite: boolean): void => {
  ctx.save();
  if (run.id === "NIGHT") {
    const { core, charge } = run.night;
    if (!lite) drawGlow(ctx, core.x, core.y, 205 + charge * 0.4, "#ffb648", 0.34 + 0.05 * Math.sin(time * 0.002));
    if (!piece(ctx, "central", core.x, core.y, 292, 1)) {
      ctx.fillStyle = "#ffcf6a";
      ctx.beginPath(); ctx.arc(core.x, core.y, 46, 0, TURN); ctx.fill();
    }
    drawGlow(ctx, core.x, core.y - 12, 62 + 5 * Math.sin(time * 0.0031), "#ffd98a", 0.5);
  } else if (run.id === "MAREA") drawTideGround(ctx, run.tide, view, time, lite);
  else if (run.id === "SIMBIA") drawSymbiaGround(ctx, run.symbia, view, time, lite);
  else {
    const { voices, gongs, gate } = run.nula;
    if (gate.open || run.nula.stage < 4) {
      const wake = gate.open ? Math.min(1, gate.ageMs / 900) : 0;
      if (wake > 0) drawGlow(ctx, gate.x, gate.y, 150 * wake + 10 * Math.sin(time * 0.003), "#ffc24d", 0.55 * wake);
      piece(ctx, "umbral", gate.x, gate.y, 176, 0.45 + 0.55 * wake);
      if (wake < 1) { ctx.fillStyle = `rgba(4,14,20,${(0.86 * (1 - wake)).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(gate.x, gate.y, 47, 41, 0, 0, TURN); ctx.fill(); }
    }
    for (const gong of gongs) {
      if (gong.broken) {
        // What is left of the bell flies apart, and then only dust stays.
        const t = Math.min(1, gong.ageMs / 1_100);
        if (t >= 1) continue;
        for (let shard = 0; shard < (lite ? 7 : 14); shard += 1) {
          const angle = shard * 2.4 + gong.x, out = 20 + t * (90 + (shard % 5) * 34);
          ctx.save();
          ctx.translate(gong.x + Math.cos(angle) * out, gong.y + Math.sin(angle) * out);
          ctx.rotate(angle + t * 5);
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = shard % 2 ? "#dffcf8" : "#6ff0e4";
          ctx.beginPath(); ctx.moveTo(-5, -16); ctx.lineTo(6, 0); ctx.lineTo(-3, 15); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        continue;
      }
      drawGlow(ctx, gong.x, gong.y, 96 + 6 * Math.sin(time * 0.002 + gong.x), "#58e6da", 0.4);
      piece(ctx, "gong", gong.x, gong.y - 10, 168);
    }
    for (const voice of voices) {
      const bob = Math.sin(time * 0.0016 + voice.x) * 4;
      if (voice.free) drawGlow(ctx, voice.x, voice.y + bob, 92, "#ffc24d", 0.5);
      if (!piece(ctx, voice.free ? "voiceOn" : "voiceOff", voice.x, voice.y + bob, voice.free ? 128 : 116)) {
        ctx.fillStyle = voice.free ? "#ffd166" : "#58d8cf";
        ctx.beginPath(); ctx.arc(voice.x, voice.y + bob, 14, 0, TURN); ctx.fill();
      }
    }
  }
  ctx.restore();
};

let shadeCanvas: HTMLCanvasElement | null = null;
let soft: HTMLCanvasElement | null = null;
const softLight = (): HTMLCanvasElement | null => {
  if (soft) return soft;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const light = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  light.addColorStop(0, "rgba(0,0,0,1)");
  light.addColorStop(0.52, "rgba(0,0,0,0.92)");
  light.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 96, 96);
  soft = canvas;
  return canvas;
};
export const realmLamps = (run: RealmRun, pilot: Point, posts: readonly Point[]): Lamp[] => run.id === "NULA" ? nulaLamps(run.nula, pilot) : run.id !== "NIGHT" ? [] : [
  { ...pilot, r: 250, a: 1 }, { x: run.night.core.x, y: run.night.core.y, r: 330 + run.night.charge * 1.5, a: 1 },
  ...posts.map(({ x, y }) => ({ x, y, r: 200, a: 0.95 })),
];
/** The dark is painted small and stretched once: a light is a hole in it, so it costs the same with one or with twenty. */
export const drawRealmDark = (ctx: CanvasRenderingContext2D, run: RealmRun, view: View, pilot: Point, posts: readonly Point[], foes: readonly Enemy[], lite: boolean): void => {
  const shade = realmShade(run);
  if (shade <= 0.01) return;
  const margin = 24, width = view.right - view.left + margin * 2, height = view.bottom - view.top + margin * 2, grain = lite ? 9 : 5;
  const w = Math.max(8, Math.ceil(width / grain)), h = Math.max(8, Math.ceil(height / grain)), light = softLight();
  shadeCanvas ??= document.createElement("canvas");
  if (shadeCanvas.width !== w || shadeCanvas.height !== h) { shadeCanvas.width = w; shadeCanvas.height = h; }
  const paint = shadeCanvas.getContext("2d");
  if (!paint || !light) return;
  paint.globalCompositeOperation = "copy";
  paint.globalAlpha = 1;
  paint.fillStyle = run.id === "NULA" ? `rgba(2,9,13,${shade.toFixed(3)})` : `rgba(5,6,24,${shade.toFixed(3)})`;
  paint.fillRect(0, 0, w, h);
  paint.globalCompositeOperation = "destination-out";
  // El Gran Oído has a light of its own inside: a thing that size is never a surprise.
  const great = run.id === "NULA" ? foes.flatMap(({ x, y, size, hollow, isDead }) => hollow && !isDead ? [{ x, y, r: size * 2.6, a: hollow.mind === "WANDER" ? 0.4 : 0.85 }] : []) : [];
  for (const { x, y, r, a } of [...realmLamps(run, pilot, posts), ...great]) {
    const lx = (x - view.left + margin) / grain, ly = (y - view.top + margin) / grain, lr = r * 1.25 / grain;
    if (lx < -lr || ly < -lr || lx > w + lr || ly > h + lr) continue;
    paint.globalAlpha = Math.max(0, Math.min(1, a));
    paint.drawImage(light, lx - lr, ly - lr, lr * 2, lr * 2);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(shadeCanvas, view.left - margin, view.top - margin, width, height);
  ctx.restore();
};

const word = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void => {
  ctx.font = `800 ${size}px ${FACE}`;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(3,8,14,0.9)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};
/** Points to what is out of sight, from the edge of the picture. */
const pointer = (ctx: CanvasRenderingContext2D, view: View, from: Point, to: Point, color: string, time: number, thumbs: number): void => {
  const pad = 34, bottom = view.bottom - thumbs;
  if (to.x > view.left + 10 && to.x < view.right - 10 && to.y > view.top + 10 && to.y < bottom) return;
  const angle = Math.atan2(to.y - from.y, to.x - from.x), c = Math.cos(angle), s = Math.sin(angle);
  const reach = Math.min(c > 0 ? (view.right - pad - from.x) / c : c < 0 ? (view.left + pad - from.x) / c : 1e9, s > 0 ? (bottom - pad - from.y) / s : s < 0 ? (view.top + pad + 46 - from.y) / s : 1e9);
  if (!(reach > 0) || reach > 1e8) return;
  ctx.save();
  ctx.translate(from.x + c * reach, from.y + s * reach);
  drawGlow(ctx, 0, 0, 24, color, 0.55 + 0.2 * Math.sin(time * 0.005));
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(3,8,14,0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, 9); ctx.lineTo(-4, 0); ctx.lineTo(-8, -9); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.restore();
};
export interface SignOptions { language: "es" | "en"; compact: boolean; soft: boolean; lite: boolean; thumbs: number }
const drawNulaSigns = (ctx: CanvasRenderingContext2D, nula: NulaState, foes: readonly Enemy[], pilot: Point, view: View, time: number, options: SignOptions): void => {
  // Sound can be seen: a ring for each one, as wide as it was heard.
  for (const { x, y, reach, ageMs, kind } of nula.noises) {
    const t = ageMs / 1_500, color = kind === "SONG" ? "#ffd166" : kind === "CRASH" ? "#ffffff" : "#ff9f8a";
    ctx.globalAlpha = (1 - t) ** 1.6 * (options.soft ? 0.45 : 0.8);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2 * (1 - t) + 0.8;
    ctx.beginPath(); ctx.arc(x, y, reach * (1 - (1 - t) ** 3), 0, TURN); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const voice of nula.voices) {
    if (voice.free) continue;
    if (Math.hypot(voice.x - pilot.x, voice.y - pilot.y) < VOICE_REACH * 1.9 || voice.progress > 0) ringed(ctx, voice.x, voice.y, VOICE_REACH * 0.72, voice.progress, "#ffd166", 4);
    pointer(ctx, view, pilot, voice, "#7ff3e6", time, options.thumbs);
  }
  if (nula.gate.open) {
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 0.004);
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(nula.gate.x, nula.gate.y, GATE_REACH + 8 + 5 * Math.sin(time * 0.004), 0, TURN); ctx.stroke();
    ctx.globalAlpha = 1;
    pointer(ctx, view, pilot, nula.gate, "#ffd166", time, options.thumbs);
  }
  for (const gong of nula.gongs) if (!gong.broken) {
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = "#7ff3e6";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(gong.x, gong.y, GONG_REACH, 0, TURN); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const { singer } = nula;
  if (singer) {
    const { color } = getCollectibleEnergyDefinition(singer.energy), beat = 1 - Math.max(0, singer.beatMs) / 900;
    drawGlow(ctx, singer.x, singer.y, 40 + 14 * beat, color, 0.6);
    ringed(ctx, singer.x, singer.y, 26, singer.leftMs / SONG_MS, color, 3);
    // Notes that leave it one after another.
    for (let note = 0; note < 3; note += 1) {
      const t = (time * 0.0007 + note / 3) % 1, x = singer.x + Math.sin(note * 2.6 + t * 4) * 18, y = singer.y - 24 - t * 46;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = ctx.fillStyle = "#fff4d6";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y, 4.4, 3.2, -0.4, 0, TURN); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 4, y - 1); ctx.lineTo(x + 4, y - 15); ctx.quadraticCurveTo(x + 10, y - 13, x + 10, y - 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Whoever heard something says so, in the dark too: a dotted line to the place it is going to, never to you.
  for (const foe of foes) {
    const { ear, hollow } = foe;
    if (foe.isDead || !ear) continue;
    if (foe.x < view.left - 60 || foe.x > view.right + 60 || foe.y < view.top - 60 || foe.y > view.bottom + 60) continue;
    if (ear.mind === "SLEEP") {
      if (Math.hypot(foe.x - pilot.x, foe.y - pilot.y) < 260) {
        const t = (time * 0.0004 + ear.lap) % 1;
        ctx.globalAlpha = 0.7 * (1 - t);
        word(ctx, "z", foe.x + 12 + t * 10, foe.y - 18 - t * 16, 11 + t * 5, "#a9dcd6");
        ctx.globalAlpha = 1;
      }
      continue;
    }
    if (ear.mind === "DRIFT" || hollow && hollow.mind !== "WANDER") continue;
    const hunts = ear.mind === "HUNT", color = hunts ? "#ff9f8a" : "#ffd166", up = foe.size * figureOf("foe") + 15;
    if (hunts && !options.lite) {
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 8]);
      ctx.beginPath(); ctx.moveTo(foe.x, foe.y); ctx.lineTo(ear.goal.x, ear.goal.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    for (let wave = 0; wave < 3; wave += 1) {
      ctx.globalAlpha = hunts ? 0.95 - wave * 0.22 : 0.5;
      ctx.beginPath(); ctx.arc(foe.x, foe.y - up + 6, 4 + wave * 4.5, -Math.PI * 0.78, -Math.PI * 0.22); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
};
const drawNightSigns = (ctx: CanvasRenderingContext2D, night: NightState, pilot: Point, view: View, time: number, options: SignOptions): void => {
  const { core, charge, hurtMs } = night, y = core.y + 126, wide = 118, hurt = hurtMs < 500;
  // What was gathered covers what the station can take: gold over white.
  ctx.fillStyle = "rgba(3,8,20,0.72)";
  ctx.beginPath(); ctx.roundRect(core.x - wide / 2 - 4, y - 4, wide + 8, 15, 7); ctx.fill();
  ctx.fillStyle = core.integrity > 50 ? "#e8f1ff" : core.integrity > 25 ? "#ffb36b" : "#ff6b6b";
  ctx.beginPath(); ctx.roundRect(core.x - wide / 2, y, Math.max(3, wide * core.integrity / 100), 7, 3.5); ctx.fill();
  if (charge > 0) {
    ctx.fillStyle = "#ffcf5c";
    ctx.beginPath(); ctx.roundRect(core.x - wide / 2, y, Math.max(3, wide * charge / 100), 4, 2); ctx.fill();
  }
  if (hurt) {
    ctx.globalAlpha = (1 - hurtMs / 500) * (options.soft ? 0.4 : 0.85);
    ctx.strokeStyle = charge > 0 ? "#ffcf5c" : "#ff6b6b";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(core.x, core.y, CORE_REACH + 6, 0, TURN); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  pointer(ctx, view, pilot, core, hurt ? "#ff8a7a" : "#ffcf5c", time, options.thumbs);
};
/** Over the dark, because it has to be read in it. */
export const drawRealmSigns = (
  ctx: CanvasRenderingContext2D, run: RealmRun, foes: readonly Enemy[], pilot: Point, view: View, time: number, options: SignOptions,
): void => {
  ctx.save();
  ctx.lineCap = "round";
  if (run.id === "NULA") drawNulaSigns(ctx, run.nula, foes, pilot, view, time, options);
  else if (run.id === "NIGHT") drawNightSigns(ctx, run.night, pilot, view, time, options);
  else {
    if (run.id === "SIMBIA") drawHeartRings(ctx, run.symbia, pilot, time, (x, y, r, share, color, width) => ringed(ctx, x, y, r, share, color, width));
    for (const goal of run.id === "MAREA" ? tideGoals(run.tide, pilot) : symbiaGoals(run.symbia, pilot)) pointer(ctx, view, pilot, goal, goal.color, time, options.thumbs);
  }
  ctx.restore();
};

const LISTENERS: Readonly<Record<string, number>> = { NULA_MURMUR: 2.25, NULA_STALKER: 2.15, NULA_LISTENER: 1.85 };
export const isBlind = (type: string): boolean => type in LISTENERS;
/** At the current origin, looking where it goes. Its fins beat, and El Gran Oído trembles before it runs. */
export const drawBlind = (ctx: CanvasRenderingContext2D, foe: Enemy, time: number): boolean => {
  const great = foe.type === "NULA_LISTENER", size = foe.size * figureOf(great ? "boss" : "foe"), half = size * LISTENERS[foe.type], hollow = foe.hollow;
  const heading = great ? time * (hollow?.mind === "RUSH" ? 0.02 : 0.00025) : Math.atan2(foe.vy || 0, foe.vx || 1);
  const beat = foe.ear?.mind === "SLEEP" ? 0.02 * Math.sin(time * 0.0015 + foe.x) : 0.08 * Math.sin(time * (foe.ear?.mind === "HUNT" ? 0.022 : 0.007) + foe.x);
  const reels = hollow?.mind === "REEL", aims = hollow?.mind === "AIM";
  drawGlow(ctx, 0, 0, size * (great ? 2.3 : 1.7), reels ? "#8affc1" : aims || foe.ear?.mind === "HUNT" ? "#ff9f8a" : "#3fb6ae", great ? 0.5 : 0.34);
  ctx.save();
  ctx.shadowBlur = 0;
  if (aims) ctx.translate(Math.sin(time * 0.09) * 3, Math.cos(time * 0.11) * 3);
  ctx.rotate(heading);
  if (!great) ctx.scale(1, 1 + beat);
  const drawn = piece(ctx, foe.type as RealmPiece, 0, 0, half * 2);
  if (!drawn) {
    ctx.fillStyle = "#efe6d0";
    ctx.beginPath(); ctx.ellipse(0, 0, size, size * 0.7, 0, 0, TURN); ctx.fill();
  }
  ctx.restore();
  if (reels) {
    ctx.strokeStyle = "#8affc1";
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.6 + 0.35 * Math.sin(time * 0.012);
    ctx.beginPath(); ctx.arc(0, 0, size * 1.2, 0, TURN); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  return true;
};
