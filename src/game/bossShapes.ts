/**
 * ES-27 — what a boss draws in space before it hurts.
 *
 * Two bosses share this: a blow is a shape that is announced, lands at an exact
 * moment and is gone. Read by the shared warnings (omens.ts), so the pilot
 * never has to learn a new language for them.
 *
 * Simulation only: no DOM and no Math.random.
 */
import type { Omen } from "./omens";
import type { OrbiEnergyId } from "./types";

export interface Point { x: number; y: number }
export type BlowShape =
  | { kind: "DISC"; x: number; y: number; reach: number }
  | { kind: "RING"; x: number; y: number; reach: number; half: number }
  | { kind: "LANE"; x: number; y: number; angle: number; reach: number; half: number };
export interface Blow {
  shape: BlowShape;
  energy: OrbiEnergyId;
  /** Counts down to the moment it lands; below zero it is landing. */
  inMs: number;
  /** How long it had to be read. */
  warnMs: number;
  /** How long it hurts once it lands. */
  holdMs: number;
  damage: number;
  /** One blow never charges twice. */
  spent: boolean;
}
export const blow = (shape: BlowShape, energy: OrbiEnergyId, warnMs: number, holdMs: number, damage: number): Blow =>
  ({ shape, energy, inMs: warnMs, warnMs, holdMs, damage, spent: false });

export const touches = ({ shape }: Blow, at: Point, radius: number): boolean => {
  const dx = at.x - shape.x, dy = at.y - shape.y, far = Math.hypot(dx, dy);
  if (shape.kind === "DISC") return far < shape.reach + radius;
  if (shape.kind === "RING") return Math.abs(far - shape.reach) < shape.half + radius;
  const along = dx * Math.cos(shape.angle) + dy * Math.sin(shape.angle), side = Math.abs(dx * Math.sin(shape.angle) - dy * Math.cos(shape.angle));
  return along > -radius && along < shape.reach + radius && side < shape.half + radius;
};
export const isLanding = ({ inMs, holdMs }: Blow): boolean => inMs <= 0 && inMs > -holdMs;

export interface BlowStep { blows: Blow[]; landed: Blow[]; hits: Blow[] }
/** A blow lands in the frame that reaches its moment, never before. */
export const stepBlows = (blows: readonly Blow[], deltaMs: number, pilot: Point, radius: number): BlowStep => {
  const step: BlowStep = { blows: [], landed: [], hits: [] };
  for (const one of blows) {
    const before = one.inMs;
    one.inMs -= deltaMs;
    if (before > 0 && one.inMs <= 0) step.landed.push(one);
    if (isLanding(one) && !one.spent && touches(one, pilot, radius)) { one.spent = true; step.hits.push(one); }
    if (one.inMs > -one.holdMs - 240) step.blows.push(one);
  }
  return step;
};
/** The same warnings every enemy gives. Only what is close to landing is announced, the next first. */
export const blowOmens = (blows: readonly Blow[], sourceId: string, limit = 9): Omen[] => [...blows]
  .filter((one) => one.inMs > -one.holdMs)
  .sort((a, b) => a.inMs - b.inMs)
  .slice(0, limit)
  .map(({ shape, inMs, warnMs }) => ({
    shape: shape.kind === "DISC" ? "SPOT" : shape.kind, x: shape.x, y: shape.y, angle: shape.kind === "LANE" ? shape.angle : 0, reach: shape.reach,
    half: shape.kind === "DISC" ? 0 : shape.half, progress: inMs <= 0 ? 1 : Math.max(0, Math.min(1, 1 - inMs / warnMs)), active: inMs <= 0, soft: false, sourceId,
  }));
