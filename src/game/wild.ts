/**
 * ES-29 — a body that its own world moves, not the engine.
 *
 * MAREA and SIMBIA decide where their creatures go and what they are about to
 * do; the engine keeps doing the rest: shots, damage, contact and death.
 */
import type { OrbiEnergyId } from "./types";

export interface Point { x: number; y: number }
export interface Arena { width: number; height: number }
export type WildMind = "ROOT" | "ROAM" | "AIM" | "LUNGE" | "REST" | "SHELL" | "GROUND" | "GNAW" | "SPIT";
export interface Wild {
  mind: WildMind;
  leftMs: number;
  /** Where it is about to go, and how far: it is drawn before it happens. */
  angle: number;
  length: number;
  gone: number;
  /** Its own turn around things, so two of them are never the same. */
  lap: number;
  /** How much of a blow goes through. */
  guard: number;
  /** It hurts nobody by being touched: a nest, a heart. */
  harmless?: boolean;
  /** Which nest or heart of its world it is. */
  link?: number;
}
export interface WildFoe extends Point {
  id: string; type: string; vx: number; vy: number; size: number; isDead: boolean; health: number; maxHealth: number; slowTimer?: number; wild?: Wild;
}
export interface WildBirth<Kind extends string> extends Point { kind: Kind; wild: Wild; health?: number }
/** Something of the ground that is about to hurt whoever stands in it. */
export interface Blast extends Point { r: number; leftMs: number; wholeMs: number; damage: number; energy?: OrbiEnergyId }

export const wild = (mind: WildMind, lap: number, rest: Partial<Wild> = {}): Wild => ({ mind, leftMs: 0, angle: 0, length: 0, gone: 0, lap, guard: 1, ...rest });
/** The same seed always gives the same world. */
export const dice = (seed: number) => {
  let state = (seed ^ 0x9e3779b9) >>> 0;
  return (): number => {
    state = state + 0x6d2b79f5 >>> 0;
    let t = Math.imul(state ^ state >>> 15, state | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4_294_967_296;
  };
};
export const gap = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
/** Takes a step towards a place and says how far it still is. */
export const walk = (foe: WildFoe, goal: Point, pace: number, deltaMs: number): number => {
  const far = gap(foe, goal), step = Math.min(far, pace * (foe.slowTimer && foe.slowTimer > 0 ? 0.45 : 1) * deltaMs / 16.6);
  if (far < 0.5) return far;
  foe.vx = (goal.x - foe.x) / far;
  foe.vy = (goal.y - foe.y) / far;
  foe.x += foe.vx * step;
  foe.y += foe.vy * step;
  return far - step;
};
/** Nobody stands on top of anybody: each one gives way a little. */
export const giveWay = (foes: readonly WildFoe[], deltaMs: number): void => {
  for (let index = 0; index < foes.length; index += 1) {
    const one = foes[index];
    if (one.isDead || !one.wild || one.wild.mind === "ROOT" || one.wild.mind === "LUNGE") continue;
    for (let other = index + 1; other < foes.length; other += 1) {
      const two = foes[other];
      if (two.isDead || !two.wild || two.wild.mind === "ROOT") continue;
      const dx = one.x - two.x, dy = one.y - two.y, need = (one.size + two.size) * 1.15, far = Math.hypot(dx, dy);
      if (far >= need) continue;
      const push = (need - far) * 0.012 * Math.min(40, deltaMs) / (far || 1), x = far ? dx * push : 0.6, y = far ? dy * push : 0;
      one.x += x; one.y += y; two.x -= x; two.y -= y;
    }
  }
};
export const inside = (at: Point, { width, height }: Arena, margin = 24): void => {
  at.x = Math.max(margin, Math.min(width - margin, at.x));
  at.y = Math.max(margin, Math.min(height - margin, at.y));
};
