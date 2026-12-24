import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { drawGlow, getForgedArt, getTintedCell } from "./forgedArt";
import { LAW_CELLS } from "./worldLawArt";
import { REWARD_TEXT, type Anomaly } from "./anomalies";
import { drawNebula } from "./thirdElementArt";

/**
 * ES-14F — between sectors, three gates open around ENERGY. Flying through
 * one chooses the next sector's threat and its reward. Ignoring them is fine:
 * the run simply goes on as always.
 */
export type PortalKind = "HORDE" | "ARMOR" | "SWIFT" | "HUNT" | "CALM";
type Bilingual = Readonly<Record<"es" | "en", string>>;
export interface PortalOffer {
  name: Bilingual; threat: Bilingual; reward: Bilingual; color: string;
}
export const PORTAL_OFFERS: Readonly<Record<PortalKind, PortalOffer>> = {
  HORDE: {
    name: { es: "Ruta de la horda", en: "Horde route" },
    threat: { es: "Más enemigos", en: "More enemies" },
    reward: { es: "+1 mejora", en: "+1 upgrade" }, color: "#f87171",
  },
  ARMOR: {
    name: { es: "Ruta blindada", en: "Armored route" },
    threat: { es: "Enemigos más duros", en: "Tougher enemies" },
    reward: { es: "+3 núcleos ORBI", en: "+3 ORBI cores" }, color: "#60a5fa",
  },
  SWIFT: {
    name: { es: "Ruta veloz", en: "Swift route" },
    threat: { es: "Enemigos más rápidos", en: "Faster enemies" },
    reward: { es: "Dash al triple", en: "Dash 3x faster" }, color: "#facc15",
  },
  HUNT: {
    name: { es: "Ruta de caza", en: "Hunt route" },
    threat: { es: "Ladrón y Cartógrafo", en: "Thief and Cartographer" },
    reward: { es: "Puntos x2", en: "Score x2" }, color: "#c6ff3d",
  },
  CALM: {
    name: { es: "Ruta serena", en: "Calm route" },
    threat: { es: "Sin cambios", en: "No changes" },
    reward: { es: "+40 de escudo", en: "+40 shield" }, color: "#86efac",
  },
};
export const PORTAL_RADIUS = 40;
export const PORTAL_REACH = 44;
export const PORTAL_DISTANCE = 185;
export const PORTAL_OPEN_MS = 450;
export const HORDE_INTERVAL_MS = 2_400;
export const ARMOR_HEALTH = 1.4;
export const SWIFT_SPEED = 1.22;
/** Extra Dash recovery per millisecond on the swift route. */
export const SWIFT_DASH_RECOVERY = 2;

/** ES-19D: a gate can also lead through a universe with another rule. */
export type GateKind = PortalKind | "ANOMALY";
export interface SectorPortal { kind: GateKind; x: number; y: number; anomaly?: Anomaly }
/** What a gate says, whatever is behind it. */
export const gateOffer = ({ kind, anomaly }: Pick<SectorPortal, "kind" | "anomaly">): PortalOffer =>
  kind === "ANOMALY" && anomaly
    ? { name: anomaly.name, threat: anomaly.short, reward: REWARD_TEXT[anomaly.reward], color: anomaly.color }
    : PORTAL_OFFERS[kind === "ANOMALY" ? "CALM" : kind];
export interface PortalState {
  portals: SectorPortal[];
  ageMs: number;
  chosen: GateKind | null;
  /** The clause that was signed by flying in. */
  anomaly?: Anomaly | null;
}
export const closedPortals = (): PortalState => ({ portals: [], ageMs: 0, chosen: null });

const RISKY: readonly PortalKind[] = ["HORDE", "ARMOR", "SWIFT", "HUNT"];

/** Two different risks and one rest; the pair changes every sector. */
export const offerPortals = (sector: number): PortalKind[] => {
  const first = sector % RISKY.length;
  const second = (first + 1 + (Math.floor(sector / RISKY.length) % (RISKY.length - 1))) % RISKY.length;
  return [RISKY[first], "CALM", RISKY[second]];
};

/** No gates into a boss, nor before the first two sectors have taught the basics. */
export const opensPortals = (nextSector: number, nextIsBoss: boolean): boolean =>
  nextSector >= 3 && !nextIsBoss;

/** What the camera shows, so no gate ever opens off screen. */
export interface PortalView { left: number; right: number; top: number; bottom: number }

/** Where a whole gate and its two lines of text fit. */
const safeArea = (view: PortalView) => ({
  left: Math.max(0, view.left) + 86,
  right: Math.min(WORLD_WIDTH, view.right) - 86,
  top: Math.max(0, view.top) + 78,
  bottom: Math.min(WORLD_HEIGHT, view.bottom) - 104,
});

export const openPortals = (
  sector: number, x: number, y: number, view: PortalView, anomaly: Anomaly | null = null,
): PortalState => {
  const kinds: GateKind[] = offerPortals(sector);
  if (anomaly) kinds[2] = "ANOMALY";
  const { left, right, top, bottom } = safeArea(view);
  // Above ENERGY when the labels fit there, below otherwise.
  const above = y - top >= 170 || y - top >= bottom - y;
  const spread = Math.min(PORTAL_DISTANCE, Math.max(120, (right - left) / 2));
  const centre = Math.max(left + spread, Math.min(right - spread, x));
  return {
    ageMs: 0, chosen: null,
    portals: kinds.map((kind, index) => {
      const reach = index === 1 ? 188 : 140;
      return {
        kind, ...(kind === "ANOMALY" && anomaly ? { anomaly } : {}), x: centre + (index - 1) * spread,
        y: Math.max(top, Math.min(bottom, y + (above ? -reach : reach))),
      };
    }),
  };
};

/** The camera follows ENERGY; the gates slide just enough to stay readable. */
export const keepPortalsInView = (state: PortalState, view: PortalView, deltaMs: number): void => {
  if (state.portals.length === 0) return;
  const area = safeArea(view);
  const ease = Math.min(1, deltaMs / 140);
  const shift = (low: number, high: number, from: number, to: number) =>
    from < low ? low - from : to > high ? high - to : 0;
  // The row moves as one across, so the gates never bunch up.
  const across = shift(area.left, area.right, state.portals[0].x, state.portals.at(-1)!.x);
  for (const portal of state.portals) {
    portal.x += across * ease;
    portal.y += shift(area.top, area.bottom, portal.y, portal.y) * ease;
  }
};

export const stepPortals = (
  state: PortalState, x: number, y: number, deltaMs: number,
): GateKind | null => {
  if (state.portals.length === 0) return null;
  state.ageMs += deltaMs;
  if (state.ageMs < PORTAL_OPEN_MS) return null;
  for (const portal of state.portals) {
    if (Math.hypot(portal.x - x, portal.y - y) > PORTAL_REACH) continue;
    state.chosen = portal.kind;
    state.anomaly = portal.anomaly ?? null;
    state.portals = [];
    return portal.kind;
  }
  return null;
};

const drawIcon = (ctx: CanvasRenderingContext2D, kind: GateKind, color: string): void => {
  ctx.strokeStyle = "#ffffff";
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (kind === "HORDE") {
    for (const [dx, dy, r] of [[0, -6, 6], [-10, 7, 5], [10, 7, 5]] as const) {
      ctx.moveTo(dx + r, dy);
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
    }
  } else if (kind === "ARMOR") {
    ctx.moveTo(0, -14);
    ctx.lineTo(12, -8);
    ctx.quadraticCurveTo(12, 8, 0, 14);
    ctx.quadraticCurveTo(-12, 8, -12, -8);
    ctx.closePath();
  } else if (kind === "SWIFT") {
    for (const shift of [-9, 1]) {
      ctx.moveTo(shift - 3, -10);
      ctx.lineTo(shift + 7, 0);
      ctx.lineTo(shift - 3, 10);
    }
    ctx.stroke();
    return;
  } else if (kind === "ANOMALY") {
    // Two universes that share a point.
    for (const side of [-1, 1]) {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 6, -13, side * 18, -11, side * 17, 0);
      ctx.bezierCurveTo(side * 18, 11, side * 6, 13, 0, 0);
    }
    ctx.lineWidth = 4;
    ctx.stroke();
    return;
  } else if (kind === "HUNT") {
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(0, -14, 14, 0);
    ctx.quadraticCurveTo(0, 14, -14, 0);
    ctx.moveTo(4, 0);
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
  } else {
    ctx.moveTo(0, -11);
    ctx.lineTo(0, 11);
    ctx.moveTo(-11, 0);
    ctx.lineTo(11, 0);
    ctx.lineWidth = 6;
    ctx.stroke();
    return;
  }
  ctx.fill();
  ctx.stroke();
};

const words = (ctx: CanvasRenderingContext2D, text: string, y: number, font: string, color: string) => {
  ctx.font = font;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(3,7,18,0.92)";
  ctx.strokeText(text, 0, y);
  ctx.fillStyle = color;
  ctx.fillText(text, 0, y);
};

export const drawSectorPortals = (
  ctx: CanvasRenderingContext2D, state: PortalState, time: number, language: "es" | "en",
): void => {
  if (state.portals.length === 0) return;
  const art = getForgedArt("laws");
  const open = Math.min(1, state.ageMs / PORTAL_OPEN_MS);
  const grow = 1 - (1 - open) ** 3;
  ctx.save();
  ctx.textAlign = "center";
  state.portals.forEach((portal, index) => {
    const offer = gateOffer(portal);
    ctx.save();
    ctx.translate(portal.x, portal.y + Math.sin(time * 0.0025 + index * 2) * 3);
    ctx.scale(grow, grow);
    drawGlow(ctx, 0, 0, PORTAL_RADIUS * 2.3, offer.color, 0.55);
    if (portal.kind === "ANOMALY") {
      drawNebula(ctx, "spiral", offer.color, 0, 0, PORTAL_RADIUS * 5, -time * 0.0016, 0.85);
    }
    if (art) {
      // A wormhole in the colour of what waits behind it.
      const mouth = getTintedCell("laws", LAW_CELLS.wormhole, offer.color, 0.85);
      const half = PORTAL_RADIUS * 1.62;
      ctx.save();
      ctx.rotate(-time * 0.0011);
      if (mouth) ctx.drawImage(mouth, -half, -half, half * 2, half * 2);
      ctx.restore();
    } else {
      ctx.fillStyle = "rgba(4,8,22,0.85)";
      ctx.beginPath();
      ctx.arc(0, 0, PORTAL_RADIUS * 0.86, 0, Math.PI * 2);
      ctx.fill();
    }
    drawGlow(ctx, 0, 0, PORTAL_RADIUS * 0.8, "#050a1c", 0.95);
    drawIcon(ctx, portal.kind, offer.color);
    if (!art) {
      ctx.strokeStyle = offer.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, PORTAL_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0, open * 2 - 1);
    words(ctx, offer.reward[language], PORTAL_RADIUS * 1.42 + 14, "900 14px Inter, system-ui, sans-serif", "#ffffff");
    words(ctx, offer.threat[language], PORTAL_RADIUS * 1.42 + 30, "700 12px Inter, system-ui, sans-serif", offer.color);
    ctx.restore();
  });
  ctx.restore();
};
