/**
 * ES-24A: how close the battlefield is seen.
 *
 * On a computer 480 world units fill the short side of the window. On a phone
 * the same 480 left each ORBI with two millimetres. In the hand the camera
 * comes closer and every figure is drawn a little larger than its body. The
 * bodies themselves, their reach and their speed are the same everywhere.
 */
export const FULL_VIEW_UNITS = 480;
const CLOSEST_VIEW_UNITS = 360;
/** World units shown per CSS pixel of the short side, held in the hand. */
const UNITS_PER_PIXEL = 1.02;
/** Everyone in the hand, but never so far that a full swarm looks like dust. */
export const HAND_MIN_ZOOM = 0.9;

export const viewUnits = (shortSide: number, inHand: boolean): number => !inHand ? FULL_VIEW_UNITS
  : Math.round(Math.max(CLOSEST_VIEW_UNITS, Math.min(FULL_VIEW_UNITS, shortSide * UNITS_PER_PIXEL)));

export interface Figures { orbi: number; energy: number; foe: number; boss: number; loot: number }
const TRUE_SIZE: Figures = Object.freeze({ orbi: 1, energy: 1, foe: 1, boss: 1, loot: 1 });
const IN_HAND: Figures = Object.freeze({ orbi: 1.32, energy: 1.24, foe: 1.2, boss: 1.06, loot: 1.2 });

/** The larger the shown unit, the less the figures need to grow. */
export const projectFigures = (units: number, inHand: boolean): Figures => {
  if (!inHand || units >= FULL_VIEW_UNITS) return TRUE_SIZE;
  return IN_HAND;
};

let figures = TRUE_SIZE;
/** Set once per frame by the engine; only the painters read it. */
export const setFigures = (next: Figures): void => { figures = next; };
export const figureOf = (who: keyof Figures): number => figures[who];

/** CSS height of the strip of indicators that floats over the top of the fight. */
export const HUD_STRIP = 45;
/** What the notch or the rounded corner of a phone takes from the top, in CSS pixels. */
export const readSafeTop = (): number => {
  if (typeof document === "undefined") return 0;
  const value = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--orbi-safe-top"));
  return Number.isFinite(value) ? Math.max(0, Math.min(80, value)) : 0;
};
