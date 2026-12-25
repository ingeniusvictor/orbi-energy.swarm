/**
 * ES-24B: the way up.
 *
 * On a phone held upright the arena stands up and the whole battle climbs
 * through space without end. Nothing pushes ENERGY: it flies where the pilot
 * wants. What is not flying with it (the sky, the worlds left behind, black
 * holes, rivers of plasma, what the fallen drop) comes from above and stays
 * below. Whoever attacks comes mostly from ahead.
 */
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import type { WorldLawState } from "./worldLaws";

/** World units climbed per second while a sector is fought. */
export const CRUISE = 70;
/** How much of the climb is felt by what floats at the depth of the fight. */
export const DRIFT_SHARE = 0.34;
export type AscentGoal = "CRUISE" | "TRAVEL" | "DUEL" | "ENTRANCE" | "STILL";
const PACE: Readonly<Record<AscentGoal, number>> = { CRUISE: 1, TRAVEL: 3.4, DUEL: 0.62, ENTRANCE: 5.2, STILL: 0 };

export interface Ascent {
  /** World units climbed since the run began. */
  climbed: number;
  /** Times the cruising speed, always easing towards what the moment asks for. */
  pace: number;
}
export const createAscent = (): Ascent => ({ climbed: 0, pace: 1 });

/** Returns how far down whatever floats has moved. */
export const stepAscent = (state: Ascent, goal: AscentGoal, deltaMs: number): number => {
  if (!(deltaMs > 0)) return 0;
  state.pace += (PACE[goal] - state.pace) * (1 - Math.exp(-deltaMs / 620));
  const climbed = CRUISE * state.pace * deltaMs / 1000;
  state.climbed += climbed;
  // A leap between sectors is seen in the sky; the arena never slides away under the pilot.
  return Math.min(climbed, CRUISE * 1.3 * deltaMs / 1000) * DRIFT_SHARE;
};

/** Where on the screen ENERGY flies: low, with the way ahead open. Both ends in view units. */
export const flightLine = (viewHeight: number, top: number, bottom: number): number =>
  // On a short phone it flies a little higher: the swarm and a notice still fit above the thumbs.
  top + Math.max(0, Math.min((viewHeight - top - bottom) * 0.68, viewHeight - top - bottom - 212));

/** The way ahead is open already: flying up moves the view little, so ENERGY never sinks onto the notices. */
export const lookAhead = (direction: number, climbs: boolean): number =>
  climbs && direction < 0 ? direction * 0.4 : direction;

const dice = (seed: number): number => { const wave = Math.sin(seed * 78.233 + 4.1) * 43_758.5453; return wave - Math.floor(wave); };

/**
 * Black holes and rivers come from above and return there once they are left
 * behind. A law that is being tamed waits: it never slips from under the pilot.
 */
export const driftWorldLaw = (state: WorldLawState, down: number): void => {
  const { taming } = state;
  if (down <= 0 || taming.active || taming.charge.some((charge) => charge > 0)) return;
  for (const well of state.wells) {
    well.y += down;
    if (well.y < WORLD_HEIGHT + well.radius) continue;
    well.y = -well.radius;
    well.x = 170 + dice(well.x + state.sector * 7) * (WORLD_WIDTH - 340);
  }
  for (const [index, belt] of state.belts.entries()) {
    belt.y += down;
    if (belt.y > WORLD_HEIGHT + belt.half) belt.y = -belt.half;
    const press = state.presses[index];
    if (press) press.y = belt.y;
  }
};

/** What the fallen drop comes down to the pilot, and waits there instead of leaving. */
export const driftLoot = (y: number, pilotY: number, down: number): number =>
  y >= Math.min(WORLD_HEIGHT - 60, pilotY + 40) ? y : y + down * 1.6;

/**
 * An entrance chosen for an arena lying down, moved ahead of the pilot: most
 * of the ones that would come from behind cross to the other side.
 */
export const fromAhead = (
  spot: { x: number; y: number }, pilot: { x: number; y: number }, view: { top: number; bottom: number }, roll: number,
): { x: number; y: number } => {
  if (spot.y < pilot.y - 60 || roll < 0.12) return spot;
  // Not from inside the screen: either above it, or level with its upper half and to one side.
  const y = view.top > 40 ? Math.max(16, view.top - 70) : Math.max(16, view.top + (view.bottom - view.top) * 0.2);
  return { x: spot.x, y };
};

/** ES-24B: how far the climb of this sector goes, from the clock that already rules it. */
export const sectorClimb = (remainingMs: number, durationMs: number): number =>
  durationMs > 0 ? Math.max(0, Math.min(1, 1 - remainingMs / durationMs)) : 0;
