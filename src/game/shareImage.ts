/**
 * ES-14F — hands the run picture to whatever the device offers: the Android
 * share sheet, the browser's own one, or a plain download.
 */
export type ShareOutcome = "SHARED" | "SAVED" | "CANCELLED" | "UNAVAILABLE";
interface NativeShare {
  shareImage(options: { data: string; name: string; text: string }): Promise<unknown>;
}
interface CapacitorWindow {
  Capacitor?: { isNativePlatform?: () => boolean; Plugins?: { OrbiShare?: NativeShare } };
}
export const SHARE_FILE_NAME = "orbi-energy-swarm.png";

const nativeShare = (): NativeShare | null => {
  const bridge = (window as unknown as CapacitorWindow).Capacitor;
  return bridge?.isNativePlatform?.() ? bridge.Plugins?.OrbiShare ?? null : null;
};

const toBlob = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, "image/png"));

export const shareImage = async (
  canvas: HTMLCanvasElement, text: string, url: string,
): Promise<ShareOutcome> => {
  const native = nativeShare();
  if (native) {
    try {
      await native.shareImage({
        data: canvas.toDataURL("image/png").split(",")[1], name: SHARE_FILE_NAME, text: `${text} ${url}`,
      });
      return "SHARED";
    } catch { return "UNAVAILABLE"; }
  }
  const blob = await toBlob(canvas);
  if (!blob) return "UNAVAILABLE";
  const file = new File([blob], SHARE_FILE_NAME, { type: "image/png" });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${text} ${url}` });
      return "SHARED";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "CANCELLED";
    }
  }
  return saveImage(canvas);
};

export const saveImage = async (canvas: HTMLCanvasElement): Promise<ShareOutcome> => {
  const blob = await toBlob(canvas);
  if (!blob) return "UNAVAILABLE";
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = SHARE_FILE_NAME;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
  return "SAVED";
};
