import { FORGED_ORBI_RADIUS, getForgedOrbiStage } from "./forgedOrbis";
import type { OrbiMember } from "./types";

/**
 * ES-15B — ORBI are someone. The dark glass that carries their emblem is also
 * their face, like ENERGY's: when something matters, the emblem gives way to
 * two eyes. It only looks: no speed, damage or rule depends on a mood.
 */
export type OrbiMood =
  | "CALM" | "PEEK" | "CURIOUS" | "SLEEPY" | "JOY" | "AWE" | "FIERCE" | "SCARED" | "SAD";

/** A stronger feeling is not interrupted by a weaker one. */
const WEIGHT: Readonly<Record<OrbiMood, number>> = {
  CALM: 0, PEEK: 1, CURIOUS: 2, SLEEPY: 2, FIERCE: 3, JOY: 4, AWE: 5, SCARED: 5, SAD: 6,
};
interface Feeling { mood: OrbiMood; sinceMs: number; untilMs: number }
export interface SwarmFeelings {
  all: Feeling | null;
  solo: Map<string, Feeling>;
  /** What everybody would look at right now, in world units. */
  look: { x: number; y: number } | null;
  fierce: boolean;
  weak: boolean;
  resting: boolean;
  idleMs: number;
}
export const createSwarmFeelings = (): SwarmFeelings => ({
  all: null, solo: new Map(), look: null, fierce: false, weak: false, resting: false, idleMs: 0,
});

const alive = (feeling: Feeling | null | undefined, now: number): feeling is Feeling =>
  Boolean(feeling && now < feeling.untilMs);

export const feelTogether = (state: SwarmFeelings, mood: OrbiMood, now: number, forMs: number): void => {
  if (alive(state.all, now) && WEIGHT[state.all.mood] > WEIGHT[mood]) return;
  // The same feeling again just lasts longer: the eyes do not reopen.
  if (alive(state.all, now) && state.all.mood === mood) {
    state.all.untilMs = Math.max(state.all.untilMs, now + forMs);
    return;
  }
  state.all = { mood, sinceMs: now, untilMs: now + forMs };
};

export const feelAlone = (state: SwarmFeelings, id: string, mood: OrbiMood, now: number, forMs: number): void => {
  if (state.solo.size > 60) for (const [key, value] of state.solo) if (!alive(value, now)) state.solo.delete(key);
  state.solo.set(id, { mood, sinceMs: now, untilMs: now + forMs });
};

const OPEN_MS = 130;
const SLEEP_AFTER_MS = 5_500;

export interface OrbiExpression { mood: OrbiMood; open: number }
const CALM: OrbiExpression = { mood: "CALM", open: 0 };

const openness = (feeling: Feeling, now: number): number =>
  Math.max(0, Math.min(1, (now - feeling.sinceMs) / OPEN_MS, (feeling.untilMs - now) / OPEN_MS));

/** What this ORBI shows now. Deterministic: same clock, same face. */
export const projectExpression = (
  state: SwarmFeelings, id: string, index: number, now: number,
): OrbiExpression => {
  // Reactions travel through the swarm instead of happening in unison.
  const late = now - (index % 7) * 45;
  const together = alive(state.all, late) && late >= state.all.sinceMs ? state.all : null;
  const alone = state.solo.get(id);
  const own = alive(alone, now) ? alone : null;
  const strongest = own && (!together || WEIGHT[own.mood] >= WEIGHT[together.mood]) ? own : together;
  if (strongest) return { mood: strongest.mood, open: openness(strongest, strongest === own ? now : late) };
  if (state.fierce) return { mood: "FIERCE", open: 1 };
  if (state.weak && index % 3 === 0) return { mood: "SCARED", open: 1 };
  if (state.resting) {
    if (state.idleMs > SLEEP_AFTER_MS + index * 420) return { mood: "SLEEPY", open: 1 };
    // Between sectors they look around, and still show which energy they are.
    const turn = (now + index * 811) % 5_200;
    return { mood: "CURIOUS", open: Math.max(0, Math.min(1, turn / OPEN_MS, (3_700 - turn) / OPEN_MS)) };
  }
  // In the middle of the fight each one opens its eyes now and then.
  const period = 9_000 + (index * 1_357) % 5_000;
  const phase = (now + index * 2_311) % period;
  if (phase > 1_500) return CALM;
  return { mood: "PEEK", open: Math.max(0, Math.min(1, phase / OPEN_MS, (1_500 - phase) / OPEN_MS)) };
};

/** Joy jumps and fear trembles; everything else keeps its place. */
export const projectMoodMotion = (
  expression: OrbiExpression, index: number, now: number, reducedMotion: boolean,
): { x: number; y: number } => {
  if (reducedMotion || expression.open <= 0) return { x: 0, y: 0 };
  if (expression.mood === "JOY") {
    return { x: 0, y: -Math.abs(Math.sin(now * 0.0125 + index * 0.9)) * 6.5 * expression.open };
  }
  if (expression.mood === "SCARED") return { x: Math.sin(now * 0.09 + index * 2) * 0.9 * expression.open, y: 0 };
  return { x: 0, y: 0 };
};

/** Paints the face over the emblem. The context is already at the ORBI's centre. */
export const drawOrbiFace = (
  ctx: CanvasRenderingContext2D, member: Pick<OrbiMember, "x" | "y" | "color" | "evolutionStage">,
  expression: OrbiExpression, look: SwarmFeelings["look"], index: number, now: number,
): void => {
  const { mood, open } = expression;
  if (mood === "CALM" || open <= 0.02) return;
  const strong = WEIGHT[mood] >= 4;
  const body = FORGED_ORBI_RADIUS[getForgedOrbiStage(member.evolutionStage)];
  const glass = body * (strong ? 0.72 : 0.62);
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = Math.min(1, open * 1.6);
  ctx.fillStyle = "#050916";
  ctx.beginPath();
  ctx.arc(0, 0, glass, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = member.color;
  ctx.stroke();

  // Where it looks: the shared focus, or slowly around.
  let gazeX = Math.sin(now * 0.0011 + index * 1.9), gazeY = Math.cos(now * 0.0009 + index * 2.7) * 0.6;
  if (look) {
    const dx = look.x - member.x, dy = look.y - member.y;
    const distance = Math.hypot(dx, dy) || 1;
    gazeX = dx / distance;
    gazeY = dy / distance;
  }
  const shift = glass * (mood === "SLEEPY" || mood === "JOY" || mood === "SAD" ? 0.04 : 0.17);
  ctx.translate(gazeX * shift, gazeY * shift);

  // Everyone blinks on their own time.
  const blinkPhase = (now + index * 733) % 3_100;
  const blink = blinkPhase < 130 && mood !== "SCARED" && mood !== "AWE" ? 0.12 : 1;
  const lid = Math.max(0.08, open * blink);
  const apart = glass * 0.4;
  const ink = "#f8fafc";
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineCap = "round";
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(side * apart, 0);
    if (mood === "JOY") {
      ctx.lineWidth = glass * 0.21;
      ctx.beginPath();
      ctx.arc(0, glass * 0.16, glass * 0.27, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else if (mood === "SLEEPY") {
      ctx.lineWidth = glass * 0.18;
      ctx.beginPath();
      ctx.arc(0, -glass * 0.08, glass * 0.25, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    } else if (mood === "SCARED" || mood === "AWE") {
      ctx.beginPath();
      ctx.ellipse(0, 0, glass * 0.31, glass * 0.37 * lid, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0b1020";
      ctx.beginPath();
      ctx.arc(gazeX * glass * 0.08, gazeY * glass * 0.08, glass * (mood === "AWE" ? 0.19 : 0.1), 0, Math.PI * 2);
      ctx.fill();
      if (mood === "AWE") {
        ctx.fillStyle = member.color;
        ctx.beginPath();
        ctx.arc(-glass * 0.06, -glass * 0.09, glass * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = ink;
    } else if (mood === "FIERCE") {
      ctx.rotate(-side * 0.34);
      ctx.beginPath();
      ctx.moveTo(-glass * 0.25, -glass * 0.12);
      ctx.lineTo(glass * 0.25, -glass * 0.12);
      ctx.lineTo(glass * 0.2, glass * 0.2 * lid);
      ctx.lineTo(-glass * 0.2, glass * 0.2 * lid);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.rotate(mood === "SAD" ? -side * 0.42 : 0);
      ctx.beginPath();
      ctx.ellipse(0, 0, glass * 0.17, glass * (mood === "SAD" ? 0.2 : 0.32) * lid, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (mood === "SAD") {
    const fall = ((now + index * 310) % 1_300) / 1_300;
    ctx.globalAlpha *= 1 - fall;
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.arc(apart, glass * (0.3 + fall * 0.9), glass * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
};
