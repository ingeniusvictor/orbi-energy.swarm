import type { PlaceId } from "./nexus";

/** ES-25C: where each place of the station floats, for any window. Pure: same window, same station. */
export interface Spot { x: number; y: number; size: number }
export interface NexusLayout {
  upright: boolean;
  places: Record<PlaceId, Spot>;
  moons: Record<"ASTERIA" | "FERRUM" | "PYRA", Spot>;
  /** Where whoever speaks stands: one side, the other, and ENERGY in the middle. */
  stage: { a: Spot; b: Spot; energy: Spot };
  /** The orbit everybody else follows around the reactor. */
  orbit: { x: number; y: number; rx: number; ry: number; body: number };
}
type Share = readonly [x: number, y: number, size: number];
/** Upright, heights are shares of what is free between the title and the words. */
const UPRIGHT: Record<PlaceId, Share> = {
  FLY: [.5, .368, .84], TACTICS: [.19, .105, .39], CODEX: [.81, .105, .39],
  HANGAR: [.17, .512, .39], CONTROLS: [.83, .504, .41], SETTINGS: [.22, .795, .39], ABOUT: [.78, .795, .39],
};
const LYING: Record<PlaceId, Share> = {
  FLY: [.5, .385, .72], HANGAR: [.285, .235, .43], CODEX: [.715, .235, .43],
  TACTICS: [.115, .40, .43], CONTROLS: [.885, .39, .45], SETTINGS: [.235, .69, .43], ABOUT: [.765, .69, .43],
};
export const projectNexus = (width: number, height: number): NexusLayout => {
  const upright = height > width;
  // Upright the station grows with the width, lying down with the height, and it never swallows the words below.
  const top = upright ? 68 : 0, floor = upright ? Math.max(height * .5, height - 210) : height * .655, free = floor - top;
  const unit = upright ? Math.min(width, free * .9) : Math.min(height, width * .58);
  const table = upright ? UPRIGHT : LYING;
  const spread = upright ? unit / width : Math.min(1, unit * 1.95 / width);
  const at = ([x, y, size]: Share): Spot => ({ x: width * (.5 + (x - .5) * (upright ? Math.max(spread, .72) : Math.max(spread, .8))), y: upright ? top + free * y : height * y, size: unit * size });
  const places = Object.fromEntries(Object.entries(table).map(([id, share]) => [id, at(share)])) as Record<PlaceId, Spot>;
  const reactor = places.FLY;
  const body = Math.max(13, Math.min(26, unit * (upright ? .042 : .045)));
  return {
    upright, places,
    moons: upright
      ? { ASTERIA: { x: width * .10, y: floor + free * .05, size: unit * .21 }, FERRUM: { x: width * .92, y: top + free * .302, size: unit * .16 }, PYRA: { x: width * .07, y: top + free * .305, size: unit * .15 } }
      : { ASTERIA: { x: width * .052, y: height * .80, size: unit * .25 }, FERRUM: { x: width * .945, y: height * .78, size: unit * .22 }, PYRA: { x: width * .625, y: height * .085, size: unit * .16 } },
    stage: {
      // Lying down the name of the reactor goes in the middle, so they talk around it.
      a: { x: upright ? width / 2 - body * 4.4 : width * .5 + body * 4.6, y: floor, size: body * 1.55 },
      b: { x: upright ? width / 2 + body * 4.4 : width * .5 + body * 7.6, y: floor - (upright ? 0 : body * .8), size: body * 1.55 },
      energy: { x: upright ? width / 2 : width * .5 - body * 5.8, y: floor - body * (upright ? .7 : .2), size: body * 5.2 },
    },
    orbit: { x: reactor.x, y: reactor.y + height * (upright ? .075 : .10), rx: Math.min(width * .44, reactor.size * (upright ? .60 : 1.05)), ry: reactor.size * (upright ? .34 : .36), body },
  };
};
