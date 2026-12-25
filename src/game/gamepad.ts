/**
 * ES-20E — a controller in the hands. Pure reading: what the pad says, what
 * changed since the last look, and which button of a screen lies in a
 * direction. The listening lives in useGamepad.ts.
 */
import { projectAnalogJoystick, type AnalogVector } from "./analogJoystick";

export type PadButton =
  | "A" | "B" | "X" | "Y" | "LB" | "RB" | "LT" | "RT" | "START" | "L3" | "R3" | "UP" | "DOWN" | "LEFT" | "RIGHT";
/** The standard layout every browser reports, whatever is printed on the pad. */
const STANDARD: Readonly<Record<PadButton, number>> = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
};
export interface PadLike {
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
}
export interface PadFrame { stick: AnalogVector; held: ReadonlySet<PadButton> }
export const RESTING_PAD: PadFrame = { stick: { x: 0, y: 0 }, held: new Set() };

/** Sticks that have aged rest a little off center. */
export const PAD_DEADZONE = 0.18;

export const readPad = (pad: PadLike): PadFrame => {
  const held = new Set<PadButton>();
  for (const [name, index] of Object.entries(STANDARD) as [PadButton, number][]) {
    const button = pad.buttons[index];
    if (button && (button.pressed || button.value > 0.5)) held.add(name);
  }
  const cross = {
    x: (held.has("RIGHT") ? 1 : 0) - (held.has("LEFT") ? 1 : 0),
    y: (held.has("DOWN") ? 1 : 0) - (held.has("UP") ? 1 : 0),
  };
  const stick = cross.x || cross.y
    ? { x: cross.x / Math.hypot(cross.x, cross.y), y: cross.y / Math.hypot(cross.x, cross.y) }
    : projectAnalogJoystick(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 1, PAD_DEADZONE);
  return { stick, held };
};

export const justPressed = (before: PadFrame, now: PadFrame): PadButton[] =>
  [...now.held].filter((button) => !before.held.has(button));

/** What each button asks for in a fight, in the words the keyboard already uses. */
export const FIGHT_KEYS: Readonly<Partial<Record<PadButton, string>>> = {
  A: "E", X: "O", Y: "Q", B: "F", RT: "G", LT: "T", START: "P", L3: "C", R3: "V",
};

export type Heading = "UP" | "DOWN" | "LEFT" | "RIGHT";
export const headingOf = ({ x, y }: AnalogVector): Heading | null => {
  if (Math.hypot(x, y) < 0.45) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? "RIGHT" : "LEFT") : (y > 0 ? "DOWN" : "UP");
};

export interface Box { left: number; top: number; right: number; bottom: number }
/**
 * The nearest box in a direction. Straight ahead counts more than close by:
 * moving down a list never jumps to the column next to it.
 */
export const nearestInDirection = (from: Box, boxes: readonly Box[], heading: Heading): number => {
  const across = heading === "LEFT" || heading === "RIGHT";
  const sign = heading === "RIGHT" || heading === "DOWN" ? 1 : -1;
  const middle = (box: Box) => across
    ? { along: (box.left + box.right) / 2, side: (box.top + box.bottom) / 2 }
    : { along: (box.top + box.bottom) / 2, side: (box.left + box.right) / 2 };
  const here = middle(from);
  let best = -1, least = Infinity;
  boxes.forEach((box, index) => {
    const there = middle(box);
    const ahead = (there.along - here.along) * sign;
    if (ahead <= 2) return;
    const overlap = across
      ? Math.min(from.bottom, box.bottom) - Math.max(from.top, box.top)
      : Math.min(from.right, box.right) - Math.max(from.left, box.left);
    const cost = ahead + Math.abs(there.side - here.side) * (overlap > 0 ? 0.35 : 2.4);
    if (cost < least) { least = cost; best = index; }
  });
  return best;
};
