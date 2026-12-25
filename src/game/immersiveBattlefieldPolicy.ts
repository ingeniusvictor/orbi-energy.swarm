import type { ViewportCompositionProfile } from "./viewportComposition";

type ImmersiveViewport = Pick<ViewportCompositionProfile,
  "orientation" | "touchControlsRecommended" | "coarsePointer" | "width" | "height">;

/** Layout-only selection. Native Android touch gating is unchanged.
 * Browser desktop/laptop fine-pointer landscapes share UX01/UX02's
 * panoramic Canvas and compact HUD.
 * ES-20D: a phone held upright and a tall window get the whole screen too.
 * The earlier shell stays for windows too small to hold a battlefield. */
export const projectImmersiveBattlefieldMode = (profile: ImmersiveViewport) => {
  const touchLandscape = profile.orientation === "LANDSCAPE" &&
    profile.touchControlsRecommended;
  const webLandscape = profile.orientation === "LANDSCAPE" &&
    !profile.coarsePointer && profile.width >= 480 && profile.height >= 320;
  const touchPortrait = profile.orientation === "PORTRAIT" &&
    profile.touchControlsRecommended;
  const webPortrait = profile.orientation === "PORTRAIT" &&
    !profile.coarsePointer && profile.width >= 320 && profile.height >= 480;
  return {
    touchLandscape,
    webLandscape,
    touchPortrait,
    webPortrait,
    web: webLandscape || webPortrait,
    immersive: touchLandscape || webLandscape || touchPortrait || webPortrait,
  };
};
