import { clearOfRadar } from "./hudClearance";
import { drawGlow, getForgedArt, getTintedCell } from "./forgedArt";
import { drawForgedOrbi } from "./forgedOrbis";
import { drawOrbiFace } from "./orbiFeelings";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import {
  CAGE_REACH, ESCORT_REACH, LIGHT_GRACE_MS, LIGHT_RADIUS, MISSION_TEXT, PAD_REACH,
  projectMissionCount, projectMissionGoal, projectMissionHint, projectMissionProgress, REACTOR_REPAIR_REACH,
  TOWER_REACH, ZONE_REACH, type MissionPoint, type MissionState,
} from "./sectorMissions";
import { CARGO } from "./liveCargo";
import type { OrbiEnergyId } from "./types";

/** Cells of public/assets/forged/missions.webp, packed by art/blender/pack_celestial.py. */
export const MISSION_CELLS = {
  star_off: [0, 0], star_on: [1, 0], sun: [2, 0], ark: [3, 0],
  prison: [0, 1], fragment: [1, 1], wormhole: [2, 1], corona: [3, 1],
} as const;
const CELL = 256;
type Language = "es" | "en";
interface View { left: number; top: number; right: number; bottom: number }

const CAPTIVES: readonly OrbiEnergyId[] = ["HYDRO", "QUANTUM", "AERO", "TERMO", "ATON"];
const still = (energyId: OrbiEnergyId) => ({
  energyId, color: getCollectibleEnergyDefinition(energyId).color, evolutionStage: 1 as const,
  flashTicks: 0, x: 0, y: 0, targetX: 0, targetY: 0,
});

const prop = (
  ctx: CanvasRenderingContext2D, cell: keyof typeof MISSION_CELLS, x: number, y: number, size: number,
  turn = 0, alpha = 1, tint = "",
): boolean => {
  const art = getForgedArt("missions");
  if (!art) return false;
  const [column, row] = MISSION_CELLS[cell];
  const dyed = tint ? getTintedCell("missions", [column * CELL, row * CELL, CELL, CELL], tint) : null;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  if (dyed) ctx.drawImage(dyed, -size / 2, -size / 2, size, size);
  else ctx.drawImage(art, column * CELL, row * CELL, CELL, CELL, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
};

/** Rays that turn slowly in both directions, so a star never looks still. */
const corona = (
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number, time: number, alpha: number, tint = "",
) => {
  prop(ctx, "corona", x, y, size, time * 0.00022, alpha, tint);
  prop(ctx, "corona", x, y, size * 0.86, -time * 0.00031, alpha * 0.8, tint);
};

/** The ark turns towards the next stretch of its way instead of snapping to it. */
const headings = new WeakMap<MissionState, { angle: number; at: number }>();
const headingOf = (state: MissionState, time: number): number => {
  const next = state.path[Math.min(state.leg + 1, state.path.length - 1)] ?? state.anchor;
  const goal = Math.atan2(next.y - state.anchor.y, next.x - state.anchor.x);
  const known = headings.get(state);
  if (!known) { headings.set(state, { angle: goal, at: time }); return goal; }
  const turn = Math.atan2(Math.sin(goal - known.angle), Math.cos(goal - known.angle));
  known.angle += turn * Math.min(1, Math.max(0, time - known.at) * 0.004);
  known.at = time;
  return known.angle;
};

/** The circle where ENERGY has to be, with how much is left to charge. */
const reachRing = (
  ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, ratio: number,
  color: string, time: number,
) => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 9]);
  ctx.lineDashOffset = -time * 0.02;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (ratio > 0) {
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius * Math.min(1, ratio), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ratio));
    ctx.stroke();
  }
  ctx.restore();
};

const drawSpark = (ctx: CanvasRenderingContext2D, x: number, y: number, tired: boolean, time: number, index: number) => {
  const hop = tired ? 0 : Math.abs(Math.sin(time * 0.012 + index)) * 7;
  drawGlow(ctx, x, y - hop, 46, tired ? "#7dd3fc" : "#fde047", 0.95);
  ctx.save();
  ctx.translate(x, y - hop);
  ctx.fillStyle = tired ? "#bae6fd" : "#fef08a";
  ctx.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const angle = -Math.PI / 2 + point * Math.PI / 5 + Math.sin(time * 0.006 + index) * 0.16;
    const radius = point % 2 ? 9.5 : 16;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = 5;
  ctx.strokeStyle = ctx.fillStyle;
  ctx.stroke();
  ctx.fill();
  // Two eyes: wide while it runs, half closed when it is out of breath.
  ctx.fillStyle = "#1e293b";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 4.6, 0, 2.3, tired ? 1 : 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
};

const drawPath = (ctx: CanvasRenderingContext2D, state: MissionState, time: number) => {
  ctx.save();
  ctx.strokeStyle = "#fde68a";
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.setLineDash([2, 16]);
  ctx.lineDashOffset = -time * 0.02;
  ctx.beginPath();
  ctx.moveTo(state.anchor.x, state.anchor.y);
  for (let leg = state.leg + 1; leg < state.path.length; leg += 1) ctx.lineTo(state.path[leg].x, state.path[leg].y);
  ctx.stroke();
  ctx.restore();
};

/** Everything that floats under enemies and ENERGY. Nothing here has a floor. */
export const drawMission = (
  ctx: CanvasRenderingContext2D, state: MissionState, player: MissionPoint, time: number,
): void => {
  const { kind, anchor } = state;
  const active = state.outcome === "ACTIVE";
  if (kind === "TOWERS") {
    for (const tower of state.nodes) {
      if (!tower.done && active) reachRing(ctx, tower.x, tower.y, TOWER_REACH, tower.progress, "#7dd3fc", time);
      const born = tower.done ? 1 : Math.min(1, tower.progress);
      const bob = Math.sin(time * 0.0014 + tower.x) * 3;
      if (born > 0) {
        drawGlow(ctx, tower.x, tower.y + bob, 60 + born * 96, "#ffc861", born * (0.55 + 0.1 * Math.sin(time * 0.004)));
        corona(ctx, tower.x, tower.y + bob, 120 + born * 130, time, born * 0.8);
      }
      // The cold star wakes up from inside as it charges.
      if (!tower.done) prop(ctx, "star_off", tower.x, tower.y + bob, 134);
      if (born > 0) prop(ctx, "star_on", tower.x, tower.y + bob, 134, 0, tower.done ? 1 : born * 0.85);
    }
  } else if (kind === "ZONES") {
    const current = state.nodes.findIndex((item) => !item.done);
    state.nodes.forEach((zone, index) => {
      if (zone.done) { drawGlow(ctx, zone.x, zone.y, 90, "#86efac", 0.6); return; }
      if (!active) return;
      const now = index === current;
      ctx.globalAlpha = now ? 1 : 0.35;
      reachRing(ctx, zone.x, zone.y, ZONE_REACH, zone.progress, now ? "#fde047" : "#94a3b8", time);
      if (now) drawGlow(ctx, zone.x, zone.y, 60 + zone.progress * 130, "#fde047", 0.4 + zone.progress * 0.5);
      ctx.globalAlpha = 1;
    });
  } else if (kind === "CAGES") {
    state.nodes.forEach((cage, index) => {
      if (cage.done) return;
      if (active) reachRing(ctx, cage.x, cage.y, CAGE_REACH, cage.progress, "#f472b6", time);
      const pull = 1 + Math.sin(time * 0.003 + index) * 0.03;
      drawGlow(ctx, cage.x, cage.y, 84, "#8a2be2", 0.55);
      prop(ctx, "prison", cage.x, cage.y, 148 * pull, time * 0.0005);
      // The prisoner, and then a second ring of dark matter over it.
      const captive = still(CAPTIVES[index % CAPTIVES.length]);
      ctx.save();
      ctx.translate(cage.x, cage.y + Math.sin(time * 0.005 + index) * 2);
      ctx.scale(1.55, 1.55);
      drawGlow(ctx, 0, 0, 24, captive.color, 0.6);
      drawForgedOrbi(ctx, captive, index, time, 0);
      const close = Math.hypot(cage.x - player.x, cage.y - player.y) < 230;
      drawOrbiFace(ctx, { ...captive, x: cage.x, y: cage.y },
        { mood: close ? "AWE" : "SAD", open: 1 }, player, index, time);
      ctx.restore();
      prop(ctx, "prison", cage.x, cage.y, 104 * pull, -time * 0.0009, 0.7);
    });
  } else if (kind === "SPARKS") {
    state.nodes.forEach((spark, index) => {
      if (!spark.done && active) drawSpark(ctx, spark.x, spark.y, spark.clockMs < 0, time, index);
    });
  } else if (kind === "HAUL") {
    if (active) reachRing(ctx, anchor.x, anchor.y, PAD_REACH, 0, "#86efac", time);
    drawGlow(ctx, anchor.x, anchor.y, 110, "#86efac", 0.35);
    prop(ctx, "wormhole", anchor.x, anchor.y, 190, -time * 0.0009);
    for (const crystal of state.nodes) {
      if (crystal.done || !active) continue;
      const lift = Math.sin(time * 0.005 + crystal.x) * 3;
      const tone = crystal.cargo ? CARGO[crystal.cargo].color : "#4fc3ff";
      drawGlow(ctx, crystal.x, crystal.y + lift, crystal.carried ? 42 : 70, tone, 0.85);
      const size = crystal.carried ? 48 : 84;
      prop(ctx, "fragment", crystal.x, crystal.y + lift, size, Math.sin(time * 0.0011 + crystal.x) * 0.5, 1, crystal.cargo ? tone : "");
    }
  } else if (kind === "REACTOR") {
    const health = state.integrity / 100;
    const failed = state.outcome === "FAILED";
    const color = failed ? "#64748b" : health > 0.5 ? "#7dd3fc" : health > 0.25 ? "#fbbf24" : "#f87171";
    if (active) reachRing(ctx, anchor.x, anchor.y, REACTOR_REPAIR_REACH, 0, color, time);
    if (!failed) {
      drawGlow(ctx, anchor.x, anchor.y, 150, color, 0.55 + (state.underAttack ? 0.3 * Math.sin(time * 0.02) : 0));
      corona(ctx, anchor.x, anchor.y, 250, time, 0.35 + health * 0.45, color);
    }
    prop(ctx, "sun", anchor.x, anchor.y, 178, 0, failed ? 0.45 : 1, failed ? "#475569" : health <= 0.5 ? color : "");
    if (active) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineWidth = 9;
      ctx.strokeStyle = "rgba(3,7,18,0.8)";
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 98, Math.PI * 0.75, Math.PI * 2.25);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 98, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * health));
      ctx.stroke();
      ctx.restore();
    }
  } else if (kind === "ESCORT") {
    const end = state.path[state.path.length - 1];
    drawGlow(ctx, end.x, end.y, 100, "#86efac", 0.4);
    prop(ctx, "wormhole", end.x, end.y, 184, -time * 0.0009);
    if (active) {
      drawPath(ctx, state, time);
      reachRing(ctx, anchor.x, anchor.y, ESCORT_REACH, 0,
        state.halted === "BLOCKED" ? "#f87171" : state.halted === "FAR" ? "#94a3b8" : "#fde68a", time);
    }
    const hover = Math.sin(time * 0.005) * 3;
    const heading = headingOf(state, time);
    const flying = active && state.halted === "NONE";
    drawGlow(ctx, anchor.x, anchor.y + hover, 104, "#fde68a", 0.55);
    // Engines: long while it advances, a small flame while it waits.
    for (let puff = 1; puff <= (flying ? 6 : 2); puff += 1) {
      const back = 44 + puff * 13;
      drawGlow(ctx, anchor.x - Math.cos(heading) * back, anchor.y + hover - Math.sin(heading) * back,
        (flying ? 30 : 18) - puff * 2.6, puff < 3 ? "#d9f6ff" : "#4fb4ff", 0.85 - puff * 0.11);
    }
    prop(ctx, "ark", anchor.x, anchor.y + hover, 132, heading);
  } else if (active) {
    // LIGHT: a clearing of day that wanders through the night.
    const cold = Math.min(1, state.coldMs / LIGHT_GRACE_MS);
    ctx.save();
    ctx.strokeStyle = "#fef9c3";
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, LIGHT_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawGlow(ctx, anchor.x, anchor.y, LIGHT_RADIUS * 1.15, "#fef3c7", 0.42);
    if (cold > 0.2) drawGlow(ctx, player.x, player.y, 60, "#7dd3fc", cold * 0.7);
  }
};

/** Night around the clearing. Drawn over the world and under every actor. */
export const drawMissionNight = (
  ctx: CanvasRenderingContext2D, state: MissionState, view: View,
): void => {
  if (state.kind !== "LIGHT" || state.outcome !== "ACTIVE") return;
  const dark = 0.72 * Math.min(1, state.ageMs / 1_200);
  const { x, y } = state.anchor;
  const shade = ctx.createRadialGradient(x, y, LIGHT_RADIUS * 0.82, x, y, LIGHT_RADIUS * 1.5);
  shade.addColorStop(0, "rgba(2,6,20,0)");
  shade.addColorStop(1, `rgba(2,6,20,${dark.toFixed(3)})`);
  ctx.fillStyle = shade;
  ctx.fillRect(view.left - 60, view.top - 60, view.right - view.left + 120, view.bottom - view.top + 120);
};

const outlined = (
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color: string, width: number,
) => {
  ctx.font = font;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(2,4,14,0.92)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};

export const MISSION_BANNER_MS = 4_200;
const FACE = "Inter, system-ui, sans-serif";

/** The order itself: large for a moment, then a small panel in the corner. */
export const drawMissionWords = (
  ctx: CanvasRenderingContext2D, state: MissionState, view: View, language: Language,
  compact: boolean, overtime: boolean, banner: boolean, radar = 0, player?: MissionPoint,
): void => {
  const text = MISSION_TEXT[state.kind];
  const size = compact ? 1.22 : 1;
  ctx.save();
  if (banner && state.outcome === "ACTIVE" && state.ageMs < MISSION_BANNER_MS) {
    // It waits for the name of the sector to leave: two titles never share the same spot.
    ctx.globalAlpha = Math.max(0, Math.min(1, (state.ageMs - 420) / 260, (MISSION_BANNER_MS - state.ageMs) / 500));
    ctx.textAlign = "center";
    const x = (view.left + view.right) / 2;
    ctx.font = `600 ${13.5 * size}px ${FACE}`;
    const how = ctx.measureText(text.how[language]).width;
    ctx.font = `900 ${24 * size}px ${FACE}`;
    const y = clearOfRadar(view, radar, x, view.top + (view.bottom - view.top) * (compact ? 0.31 : 0.16),
      Math.max(how, ctx.measureText(text.title[language]).width) / 2, 24 * size, 30 * size);
    outlined(ctx, text.title[language], x, y, `900 ${24 * size}px ${FACE}`, "#ffffff", 7);
    outlined(ctx, text.how[language], x, y + 23 * size, `600 ${13.5 * size}px ${FACE}`, "#fde68a", 5);
    ctx.globalAlpha = 1;
  }
  if (state.outcome !== "ACTIVE" || state.ageMs < 700) { ctx.restore(); return; }
  const hint = player ? projectMissionHint(state, player.x, player.y) : null;
  const width = (hint ? 252 : 214) * size, height = (hint ? 62 : 46) * size;
  const x = view.left + 12, y = view.top + 12;
  ctx.globalAlpha = Math.min(1, (state.ageMs - 700) / 300);
  // ES-20C: words over a shade that fades into space, not a boxed panel.
  const shade = ctx.createLinearGradient(x - 14, 0, x + width * 1.12, 0);
  shade.addColorStop(0, "rgba(3,5,20,0.8)");
  shade.addColorStop(0.62, "rgba(3,5,20,0.56)");
  shade.addColorStop(1, "rgba(3,5,20,0)");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.roundRect(x - 14, y - 4, width * 1.12 + 14, height + 8, 14);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.fillStyle = "#f8fafc";
  ctx.font = `800 ${12.5 * size}px ${FACE}`;
  ctx.fillText(text.title[language], x + 10 * size, y + 18 * size, width - 46 * size);
  const count = projectMissionCount(state);
  const progress = projectMissionProgress(state);
  ctx.textAlign = "right";
  ctx.fillStyle = "#fde68a";
  ctx.fillText(count ? `${count.done}/${count.total}` : `${Math.round(progress * 100)}%`,
    x + width - 10 * size, y + 18 * size);
  const bar = width - 20 * size;
  ctx.fillStyle = "rgba(148,163,184,0.3)";
  ctx.beginPath();
  ctx.roundRect(x + 10 * size, y + 29 * size, bar, 6 * size, 3 * size);
  ctx.fill();
  ctx.fillStyle = state.kind === "REACTOR" && progress < 0.35 ? "#f87171" : "#38bdf8";
  if (progress > 0.02) {
    ctx.beginPath();
    ctx.roundRect(x + 10 * size, y + 29 * size, bar * Math.min(1, progress), 6 * size, 3 * size);
    ctx.fill();
  }
  if (hint) {
    ctx.textAlign = "left";
    ctx.fillStyle = hint.working ? "#bbf7d0" : "#fde68a";
    ctx.font = `700 ${11.5 * size}px ${FACE}`;
    ctx.fillText(hint.text[language], x + 10 * size, y + 51 * size, bar);
  }
  if (overtime) {
    ctx.textAlign = "left";
    outlined(ctx, language === "es" ? "Tiempo extra" : "Overtime", x + 2, y + height + 16 * size,
      `800 ${12 * size}px ${FACE}`, "#fca5a5", 4);
  }
  ctx.restore();
};

/** The action, written on the thing itself, and the light that joins it to ENERGY. */
export const drawMissionCue = (
  ctx: CanvasRenderingContext2D, state: MissionState, player: MissionPoint, time: number,
  language: Language, compact: boolean,
): void => {
  const hint = projectMissionHint(state, player.x, player.y);
  if (!hint?.at) return;
  const { x, y } = hint.at;
  // What charges by staying close shows ENERGY's light going in.
  if (hint.working && (state.kind === "TOWERS" || state.kind === "ZONES" || state.kind === "CAGES")) {
    const gap = Math.hypot(x - player.x, y - player.y);
    if (gap > 26 && gap < 130) {
      const nx = -(y - player.y) / gap, ny = (x - player.x) / gap;
      for (let bead = 0; bead < 7; bead += 1) {
        const t = (time * 0.0011 + bead / 7) % 1;
        const bow = Math.sin(t * Math.PI) * 16 * (bead % 2 ? 1 : -1);
        drawGlow(ctx, player.x + (x - player.x) * t + nx * bow, player.y + (y - player.y) * t + ny * bow,
          11 + 9 * t, "#fde68a", 0.95);
      }
    }
  }
  if (!hint.cue) return;
  const size = compact ? 1.22 : 1;
  const lift = state.kind === "SPARKS" ? 34 : state.kind === "HAUL" && !hint.working ? 54 : 84;
  ctx.save();
  ctx.textAlign = "center";
  ctx.globalAlpha = hint.working ? 1 : 0.82 + 0.18 * Math.sin(time * 0.007);
  outlined(ctx, hint.cue[language], x, y - lift + (hint.working ? 0 : Math.sin(time * 0.006) * 3),
    `900 ${17 * size}px ${FACE}`, hint.working ? "#bbf7d0" : "#fef08a", 6);
  ctx.restore();
};

/** An arrow at the edge when the next goal is out of sight. */
export const drawMissionGuide = (
  ctx: CanvasRenderingContext2D, state: MissionState, player: MissionPoint, view: View, time: number,
  thumbs: number, below = 0,
): void => {
  const goal = projectMissionGoal(state, player.x, player.y);
  if (!goal) return;
  if (goal.x > view.left + 20 && goal.x < view.right - 20 && goal.y > view.top + 20 && goal.y < view.bottom - 20 - below * 0.5) return;
  const x = Math.max(view.left + 46, Math.min(view.right - 46 - thumbs, goal.x));
  const y = Math.max(view.top + 84, Math.min(view.bottom - 46 - below, goal.y));
  const angle = Math.atan2(goal.y - y, goal.x - x);
  const push = 4 + Math.sin(time * 0.009) * 4;
  ctx.save();
  ctx.translate(x, y);
  drawGlow(ctx, 0, 0, 46, "#fde047", 0.75);
  ctx.rotate(angle);
  ctx.fillStyle = "#fde047";
  ctx.strokeStyle = "rgba(2,4,14,0.9)";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(18 + push, 0);
  ctx.lineTo(-8 + push, 14);
  ctx.lineTo(-2 + push, 0);
  ctx.lineTo(-8 + push, -14);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
};

