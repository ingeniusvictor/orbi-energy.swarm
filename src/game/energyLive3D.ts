/**
 * ES-20A — the live 3D renderer of ENERGY, brought in only when it is needed.
 *
 * Three.js weighs more than the rest of the combat code. Since ENERGY's poses
 * come in one picture, the live renderer stays as the certified understudy: it
 * is downloaded only if that picture could not be loaded.
 */
import type { FotonGameplay3DFrameRequest } from "./fotonGameplay3DRenderer";
import type { QualityPreset } from "./types";

/** Same footprint as the live renderer; a test keeps both numbers equal. */
export const FOTON_GAMEPLAY_COMPOSITE_SIZE = 49.2;

type Live = typeof import("./fotonGameplay3DRenderer");
let live: Live | null = null;
let loading = false;
let wanted: QualityPreset | null = null;

export const prewarmFotonGameplay3D = (preset: QualityPreset): void => {
  wanted = preset;
  if (live) { live.prewarmFotonGameplay3D(preset); return; }
  if (loading) return;
  loading = true;
  void import("./fotonGameplay3DRenderer").then((module) => {
    live = module;
    if (wanted) module.prewarmFotonGameplay3D(wanted);
  }).catch(() => { loading = false; });
};

export const getFotonGameplay3DFrame = (request: FotonGameplay3DFrameRequest): HTMLCanvasElement | null =>
  live?.getFotonGameplay3DFrame(request) ?? null;

export const reportFotonGameplay3DCompositionFailure = (error: unknown): void => {
  live?.reportFotonGameplay3DCompositionFailure(error);
};

export const disposeFotonGameplay3D = (): void => {
  wanted = null;
  live?.disposeFotonGameplay3D();
};
