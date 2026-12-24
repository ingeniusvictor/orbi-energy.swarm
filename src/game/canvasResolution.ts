export const MAX_CANVAS_DPR = 2;

export const normalizeCanvasDpr = (
  rawDpr: number | undefined | null,
  presetMaxDpr: number = MAX_CANVAS_DPR,
) => {
  const safePresetCap =
    Number.isFinite(presetMaxDpr) && presetMaxDpr > 0
      ? Math.min(MAX_CANVAS_DPR, Math.max(1, presetMaxDpr))
      : MAX_CANVAS_DPR;

  if (!Number.isFinite(rawDpr) || !rawDpr || rawDpr <= 0) return 1;
  return Math.min(safePresetCap, Math.max(1, rawDpr));
};

export const getCanvasBackingStoreSize = (
  logicalWidth: number,
  logicalHeight: number,
  rawDpr: number | undefined | null,
  presetMaxDpr: number = MAX_CANVAS_DPR,
) => {
  const dpr = normalizeCanvasDpr(rawDpr, presetMaxDpr);
  return {
    dpr,
    width: Math.round(logicalWidth * dpr),
    height: Math.round(logicalHeight * dpr),
  };
};

/**
 * Changing a canvas size erases it. While the game is paused, choosing an
 * upgrade or in photo mode nothing draws again, so the picture has to survive.
 */
export const resizeKeepingPicture = (
  canvas: HTMLCanvasElement, width: number, height: number,
): boolean => {
  if (canvas.width === width && canvas.height === height) return false;
  const before = canvas.ownerDocument.createElement("canvas");
  before.width = canvas.width;
  before.height = canvas.height;
  const kept = canvas.width > 0 && canvas.height > 0 ? before.getContext("2d") : null;
  kept?.drawImage(canvas, 0, 0);
  canvas.width = width;
  canvas.height = height;
  if (kept) {
    const scale = Math.max(width / before.width, height / before.height);
    const w = before.width * scale, h = before.height * scale;
    canvas.getContext("2d")?.drawImage(before, (width - w) / 2, (height - h) / 2, w, h);
  }
  return true;
};
