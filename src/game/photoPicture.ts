import { getPhotoFilterProfile, type PhotoFilterId } from "./photoMode";

/** ES-20D: the frozen battle as a picture of its own, signed in a corner. */
export const composePhoto = (battle: HTMLCanvasElement, filter: PhotoFilterId): HTMLCanvasElement => {
  const picture = document.createElement("canvas");
  picture.width = battle.width;
  picture.height = battle.height;
  const ctx = picture.getContext("2d");
  if (!ctx) return battle;
  // Browsers without this property save the picture in its own light.
  ctx.filter = getPhotoFilterProfile(filter).filter;
  ctx.drawImage(battle, 0, 0);
  ctx.filter = "none";
  const size = Math.max(14, Math.round(Math.min(picture.width, picture.height) * 0.03));
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(3, 4, 20, 0.9)";
  ctx.shadowBlur = size * 0.6;
  ctx.fillStyle = "#ffd166";
  ctx.font = `900 ${size}px Inter, system-ui, sans-serif`;
  const x = picture.width - size, y = picture.height - size;
  ctx.fillText("Energy Swarm", x, y);
  const word = ctx.measureText("Energy Swarm ").width;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("ORBI", x - word, y);
  return picture;
};
