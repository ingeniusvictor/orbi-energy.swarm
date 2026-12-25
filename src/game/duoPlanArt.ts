import {
  DUO_ANNOUNCE_MS, DUO_BREAK_SHARE, DUO_PLANS, netEnds, netIsLive, type DuoPlan, type DuoState,
} from "./duoPlans";
import { drawGlow } from "./forgedArt";
import { writeSwarmNotice } from "./swarmAnatomyArt";
import { drawNebula } from "./thirdElementArt";

interface Point { x: number; y: number }
interface View { left: number; top: number; right: number; bottom: number }
const TURN = Math.PI * 2;
const GOLD = "#ffd166";
export const DUO_NOTICE_MS = 6_800;

/** A thread that breathes between two bodies; the more tension, the straighter. */
const thread = (ctx: CanvasRenderingContext2D, a: Point, b: Point, time: number, slack: number, ripples: number) => {
  const dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy) || 1, steps = Math.max(6, Math.round(long / 14));
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let step = 1; step <= steps; step += 1) {
    const t = step / steps, aside = Math.sin(t * Math.PI) * slack * Math.sin(t * ripples + time);
    ctx.lineTo(a.x + dx * t - dy / long * aside, a.y + dy * t + dx / long * aside);
  }
  ctx.stroke();
};

const drawNet = (ctx: CanvasRenderingContext2D, plan: DuoPlan, time: number, color: string) => {
  const [a, b] = netEnds(plan);
  for (const [width, alpha, tone] of [[20, 0.22, color], [8, 0.6, color], [2.6, 1, "#ffffff"]] as const) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = tone;
    ctx.lineWidth = width;
    thread(ctx, a, b, time * 0.03, 7, 26);
  }
  ctx.globalAlpha = 1;
  for (let bead = 0; bead < 6; bead += 1) {
    const t = (time * 0.0012 + bead / 6) % 1;
    drawGlow(ctx, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 22, color, 0.9);
  }
};

/** The plan in plain sight: who holds it, who it is lent to and how much is left to break it. */
export const drawDuo = (
  ctx: CanvasRenderingContext2D, state: DuoState, time: number, language: "es" | "en", compact: boolean, lite: boolean,
  /** What the screen shows across: the name of the plan is never cut by its edge. */
  sides?: { left: number; right: number },
): void => {
  ctx.save();
  ctx.lineCap = "round";
  for (const { foe } of state.dazed) {
    for (let star = 0; star < 3; star += 1) {
      const angle = time * 0.007 + star * TURN / 3;
      drawGlow(ctx, foe.x + Math.cos(angle) * (foe.size + 9), foe.y - foe.size - 7 + Math.sin(angle) * 5, 11, GOLD, 0.95);
    }
  }
  const { plan } = state;
  if (!plan) { ctx.restore(); return; }
  const { holder, partner } = plan, { color, name } = DUO_PLANS[plan.id];
  const born = Math.min(1, plan.ageMs / 320), running = plan.ageMs > DUO_ANNOUNCE_MS;
  if (netIsLive(plan)) drawNet(ctx, plan, time, color);
  else {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.24 * born;
    ctx.lineWidth = 9;
    thread(ctx, holder, partner, time * 0.006, 13, 7);
    ctx.globalAlpha = 0.95 * born;
    ctx.lineWidth = 2.4;
    thread(ctx, holder, partner, time * 0.006, 13, 7);
    ctx.globalAlpha = 1;
    // Its strength travels from the one that holds to the one that acts.
    for (let bead = 0; bead < (lite ? 2 : plan.id === "OVERLOAD" ? 6 : 3); bead += 1) {
      const t = (time * 0.0011 + bead / 3) % 1;
      drawGlow(ctx, holder.x + (partner.x - holder.x) * t, holder.y + (partner.y - holder.y) * t, 15, color, 0.95);
    }
  }
  if (plan.id === "OVERLOAD" && running) {
    const swell = Math.min(1, (plan.ageMs - DUO_ANNOUNCE_MS) / DUO_PLANS.OVERLOAD.lastsMs);
    if (!lite) drawNebula(ctx, "front", color, partner.x, partner.y, 90 + swell * 150, time * 0.004, 0.3 + swell * 0.5);
    drawGlow(ctx, partner.x, partner.y, 40 + swell * 60 + Math.sin(time * 0.03) * 8 * swell, color, 0.5 + swell * 0.4);
  }
  if (plan.id === "BULWARK" && running) {
    const facing = Math.atan2(holder.y - partner.y, holder.x - partner.x);
    for (const [width, alpha] of [[12, 0.25], [3.4, 0.95]] as const) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(partner.x, partner.y, Math.hypot(holder.x - partner.x, holder.y - partner.y) + 14, facing - 0.72, facing + 0.72);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // The one to hit: a gold ring that empties as the plan gives way.
  const held = Math.max(0, Math.min(1, 1 - (plan.strength - holder.health) / (plan.strength * DUO_BREAK_SHARE)));
  const reach = holder.size + 13 + Math.sin(time * 0.009) * 1.8;
  drawGlow(ctx, holder.x, holder.y, reach * 2.1, GOLD, 0.42 * born);
  ctx.strokeStyle = "rgba(255,209,102,0.3)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(holder.x, holder.y, reach, 0, TURN);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.beginPath();
  ctx.arc(holder.x, holder.y, reach, -Math.PI / 2, -Math.PI / 2 + TURN * held);
  ctx.stroke();
  for (let point = 0; point < 4; point += 1) {
    // Four darts that point inwards say "here" without a word.
    const angle = point * Math.PI / 2 + time * 0.0016, tip = reach + 4, back = reach + 13;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(holder.x + Math.cos(angle) * tip, holder.y + Math.sin(angle) * tip);
    ctx.lineTo(holder.x + Math.cos(angle - 0.2) * back, holder.y + Math.sin(angle - 0.2) * back);
    ctx.lineTo(holder.x + Math.cos(angle + 0.2) * back, holder.y + Math.sin(angle + 0.2) * back);
    ctx.closePath();
    ctx.fill();
  }
  const size = compact ? 1.22 : 1;
  ctx.globalAlpha = born;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.font = `800 ${13 * size}px Inter, system-ui, sans-serif`;
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = "rgba(3,7,18,0.92)";
  const y = holder.y - holder.size - 26 * size;
  const half = ctx.measureText(name[language]).width / 2 + 8;
  const x = sides && holder.x > sides.left - 60 && holder.x < sides.right + 60
    ? Math.max(sides.left + half, Math.min(sides.right - half, holder.x)) : holder.x;
  ctx.strokeText(name[language], x, y);
  ctx.fillStyle = GOLD;
  ctx.fillText(name[language], x, y);
  ctx.restore();
};

/** Told once, with the first plan. */
export const drawDuoNotice = (
  ctx: CanvasRenderingContext2D, view: View, language: "es" | "en", compact: boolean, ageMs: number,
): void => writeSwarmNotice(ctx, view, compact, ageMs, DUO_NOTICE_MS,
  language === "es" ? "Dos enemigos tienen un plan" : "Two enemies have a plan",
  language === "es" ? "Ataca al del anillo dorado o embístelo con el Dash, y el plan se rompe"
    : "Hit the one with the gold ring, or ram it with the Dash, and the plan breaks", GOLD);
