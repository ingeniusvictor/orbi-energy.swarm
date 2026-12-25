import { drawGlow } from "./forgedArt";
import type { Enemy, EnemyType } from "./types";

/**
 * ES-14G — bosses come apart. Three times during the fight, and all the way
 * at the end, a jagged piece of the very body on screen tears off and drifts
 * away. Collisions, health and attacks stay exactly where the engine has them.
 */
export const BOSS_WEDGES = 8;
/** Health left when each combat piece tears off. */
export const BREAK_HEALTH = [0.75, 0.5, 0.25] as const;
/** Remaining milliseconds of the defeat sequence when the rest falls. */
export const DEATH_BREAK_MS = [4_300, 3_750, 3_200, 2_650, 2_100] as const;
export const CORE_BURST_MS = 1_350;
const WEDGE_ORDER = [1, 4, 6, 3, 0, 5, 2, 7] as const;
const TAU = Math.PI * 2;
const STEP = TAU / BOSS_WEDGES;
const PIVOT = 1.12;

export interface BossChunk {
  wedge: number; type: EnemyType; size: number; color: string;
  x: number; y: number; vx: number; vy: number;
  angle: number; spin: number; ageMs: number; lifeMs: number;
}
export interface BossBreakState { bossId: string | null; chunks: BossChunk[] }
export const createBossBreakState = (): BossBreakState => ({ bossId: null, chunks: [] });

export const isWedgeBroken = (broken: number, wedge: number): boolean =>
  WEDGE_ORDER.indexOf(wedge as (typeof WEDGE_ORDER)[number]) < broken;

/** The same missing pieces, for a picture of the boss outside the arena. */
export const woundMask = (broken: number): string => {
  const degrees = 360 / BOSS_WEDGES;
  const rays = Array.from({ length: BOSS_WEDGES }, (_, wedge) =>
    `${isWedgeBroken(broken, wedge) ? "transparent" : "#000"} ${wedge * degrees}deg ${(wedge + 1) * degrees}deg`);
  return `radial-gradient(circle, #000 27%, transparent 29%), conic-gradient(from 90deg, ${rays.join(", ")})`;
};

/** How many pieces should be gone: by health in combat, by the clock at the end. */
export const projectBrokenWedges = (
  health: number, maxHealth: number, dyingMs: number | null,
): number => {
  if (dyingMs !== null) {
    return BREAK_HEALTH.length + DEATH_BREAK_MS.filter((mark) => dyingMs <= mark).length;
  }
  const ratio = maxHealth > 0 ? health / maxHealth : 1;
  return BREAK_HEALTH.filter((mark) => ratio <= mark).length;
};

/** Advances drifting pieces and returns the ones torn off on this frame. */
export const stepBossBreakage = (
  state: BossBreakState, boss: Enemy | null, heading: number,
  dyingMs: number | null, deltaMs: number,
): BossChunk[] => {
  const frames = deltaMs / 16.6;
  const friction = 0.965 ** frames;
  for (const chunk of state.chunks) {
    chunk.ageMs += deltaMs;
    chunk.x += chunk.vx * frames;
    chunk.y += chunk.vy * frames;
    chunk.vx *= friction;
    chunk.vy *= friction;
    chunk.angle += chunk.spin * frames;
  }
  state.chunks = state.chunks.filter((chunk) => chunk.ageMs < chunk.lifeMs);
  if (!boss) return [];
  if (state.bossId !== boss.id) {
    state.bossId = boss.id;
    // ES-23C: what a boss lost in an earlier meeting is still missing.
    boss.brokenPlates = boss.bornBroken ?? 0;
  }
  const before = boss.brokenPlates ?? 0;
  const target = Math.max(before, projectBrokenWedges(boss.health, boss.maxHealth, dyingMs));
  const torn: BossChunk[] = [];
  for (let index = before; index < target; index += 1) {
    const wedge = WEDGE_ORDER[index];
    const angle = heading + (wedge + 0.5) * STEP;
    const push = dyingMs === null ? 4.6 : 6.4;
    torn.push({
      wedge, type: boss.type, size: boss.size,
      color: boss.color.startsWith("#") ? boss.color : "#a855f7",
      x: boss.x + Math.cos(angle) * boss.size * PIVOT,
      y: boss.y + Math.sin(angle) * boss.size * PIVOT,
      vx: Math.cos(angle) * push, vy: Math.sin(angle) * push,
      angle: heading, spin: (wedge % 2 ? 1 : -1) * (0.012 + wedge * 0.0016),
      ageMs: 0, lifeMs: dyingMs === null ? 5_200 : 3_600,
    });
  }
  boss.brokenPlates = target;
  state.chunks.push(...torn);
  return torn;
};

/** A ragged cut, always the same one: neighbours share it without a gap. */
const cut = (edge: number): readonly (readonly [number, number])[] => {
  const lean = Math.sin(edge * 12.9898) * 0.16;
  const base = edge * STEP;
  return [[0.66 + 0.07 * Math.sin(edge * 4.1), base], [0.92, base + lean], [1.2, base - lean * 0.7], [2.5, base + lean * 0.5]];
};
const arcNotch = (wedge: number): readonly [number, number] =>
  [0.8 + 0.08 * Math.sin(wedge * 7.7), (wedge + 0.5) * STEP + 0.05];

const traceWedge = (ctx: CanvasRenderingContext2D, wedge: number, size: number): void => {
  const point = ([r, a]: readonly [number, number], first = false) => {
    const x = Math.cos(a) * r * size, y = Math.sin(a) * r * size;
    if (first) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  };
  const near = cut(wedge);
  const far = cut((wedge + 1) % BOSS_WEDGES).map(([r, a]) =>
    [r, wedge + 1 === BOSS_WEDGES ? a + TAU : a] as const);
  point(near[0], true);
  near.slice(1).forEach((p) => point(p));
  // Past the corners, so the outer rim of the body is never clipped.
  point([3, (wedge + 0.5) * STEP]);
  [...far].reverse().forEach((p) => point(p));
  point(arcNotch(wedge));
  ctx.closePath();
};

/** Call inside save/restore, in the body's own rotated frame. */
export const clipBrokenPlates = (
  ctx: CanvasRenderingContext2D, broken: number, size: number,
): void => {
  if (broken <= 0) return;
  const reach = size * 4;
  ctx.beginPath();
  ctx.rect(-reach, -reach, reach * 2, reach * 2);
  for (let wedge = 0; wedge < BOSS_WEDGES; wedge += 1) {
    if (isWedgeBroken(broken, wedge)) traceWedge(ctx, wedge, size);
  }
  ctx.clip("evenodd");
};

/** The wound still glows where the piece used to be. */
export const drawBrokenEdges = (
  ctx: CanvasRenderingContext2D, broken: number, size: number, time: number, color: string,
): void => {
  if (broken <= 0) return;
  const heat = 0.72 + 0.28 * Math.sin(time * 0.011);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (let wedge = 0; wedge < BOSS_WEDGES; wedge += 1) {
    if (!isWedgeBroken(broken, wedge)) continue;
    const [r0, a0] = cut(wedge)[0];
    const [r1, a1] = cut((wedge + 1) % BOSS_WEDGES)[0];
    const [rm, am] = arcNotch(wedge);
    const end = wedge + 1 === BOSS_WEDGES ? a1 + TAU : a1;
    drawGlow(ctx, Math.cos(am) * rm * size, Math.sin(am) * rm * size, size * 0.5, "#ff7a2e", 0.55 * heat);
    for (const [width, alpha, tone] of [[8, 0.28, color.startsWith("#") ? color : "#ff7a2e"], [2.2, 0.8, "#ffb066"]] as const) {
      ctx.globalAlpha = alpha * heat;
      ctx.strokeStyle = tone;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * r0 * size, Math.sin(a0) * r0 * size);
      ctx.lineTo(Math.cos(am) * rm * size, Math.sin(am) * rm * size);
      ctx.lineTo(Math.cos(end) * r1 * size, Math.sin(end) * r1 * size);
      ctx.stroke();
    }
  }
  ctx.restore();
};

export const drawBossChunks = (
  ctx: CanvasRenderingContext2D, state: BossBreakState, time: number,
  paintBody: (ctx: CanvasRenderingContext2D, type: EnemyType, size: number) => boolean,
): void => {
  for (const chunk of state.chunks) {
    const left = 1 - chunk.ageMs / chunk.lifeMs;
    const middle = (chunk.wedge + 0.5) * STEP;
    const px = Math.cos(middle) * PIVOT * chunk.size, py = Math.sin(middle) * PIVOT * chunk.size;
    ctx.save();
    ctx.translate(chunk.x, chunk.y);
    ctx.rotate(chunk.angle);
    ctx.globalAlpha = Math.min(1, left * 3);
    ctx.save();
    ctx.translate(-px, -py);
    ctx.beginPath();
    traceWedge(ctx, chunk.wedge, chunk.size);
    ctx.clip();
    const painted = paintBody(ctx, chunk.type, chunk.size);
    ctx.restore();
    if (painted) {
      // Hot where it tore, cooling as it drifts.
      const [r, a] = arcNotch(chunk.wedge);
      const flicker = 0.8 + 0.2 * Math.sin(time * 0.02 + chunk.wedge);
      drawGlow(ctx, Math.cos(a) * r * chunk.size - px, Math.sin(a) * r * chunk.size - py,
        chunk.size * 0.42, "#ff7a2e", Math.min(1, left * 1.4) * flicker * 0.9);
    }
    ctx.restore();
  }
};
