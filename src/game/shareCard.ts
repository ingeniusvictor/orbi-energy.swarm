import { calculateSwarmOffset } from "./formations";
import { drawGlow, FORGED_ART_FILES, type ForgedArtId } from "./forgedArt";
import { SUMMIT_DUELS } from "./bossSummit";
import { REALMS, type RealmId } from "./realm";
import { dayLabel } from "./dailyUniverse";
import { FORGED_ORBI_ROWS } from "./forgedOrbis";
import { FormationType, type OrbiEnergyId } from "./types";

/**
 * ES-14F — the picture of a run: the swarm you ended with, in your formation,
 * inside the world where it happened. Drawn on the device, sent nowhere.
 */
export interface ShareOrb { energyId: OrbiEnergyId; level: number; stage: number; color: string }
export interface ShareRun {
  victory: boolean;
  /** ES-16D: left the expedition by choice, with the cargo. */
  cameHome?: boolean;
  newRecord: boolean;
  score: number;
  sector: number;
  worldName: string;
  /** ES-21C: bosses beaten in the Summit. */
  summit?: number;
  /** ES-28: sectors of NULA or nights at the station. */
  realm?: { id: RealmId; steps: number };
  /** ES-30: the last universe of the run, for whoever wants to follow. */
  universe?: { name: string; code: string };
  /** ES-19E: which day this universe belongs to. */
  daily?: { key: string; name: Readonly<Record<"es" | "en", string>> };
  formation: FormationType;
  formationName: string;
  /** Sector missions completed in this run. */
  missions: number;
  backdrop: readonly ForgedArtId[];
  swarm: readonly ShareOrb[];
}
export const SHARE_WIDTH = 1200;
export const SHARE_HEIGHT = 630;
export const SHARE_URL = "https://orbi-energy-swarm-three.vercel.app/";
/** ES-30: opens the game on a universe. */
export const linkTo = (code: string): string => `${SHARE_URL}?u=${code}`;
export const SHARE_MAX_ORBS = 20;
const CENTRE_X = 850;
const CENTRE_Y = 330;
const ENERGY_SIZE = 236;

/** Your formation, enlarged, always inside the picture and clear of ENERGY. */
export const layoutShareSwarm = (
  formation: FormationType, count: number,
): { x: number; y: number }[] => {
  const total = Math.min(SHARE_MAX_ORBS, count);
  const raw = Array.from({ length: total }, (_, index) =>
    calculateSwarmOffset(formation, index, total, 0, 0));
  const reach = Math.max(1, ...raw.map(({ x, y }) => Math.hypot(x, y)));
  return raw.map(({ x, y }, index) => {
    const length = Math.hypot(x, y);
    const angle = length > 1 ? Math.atan2(y, x) : index * 2.4;
    const radius = 172 + 62 * (length / reach);
    return { x: CENTRE_X + Math.cos(angle) * radius * 1.12, y: CENTRE_Y + Math.sin(angle) * radius };
  });
};

export const composeShareText = (run: ShareRun, language: "es" | "en"): string => {
  const score = Math.round(run.score).toLocaleString(language === "es" ? "es-CL" : "en-US");
  if (run.daily) {
    const day = dayLabel(run.daily.key, language), name = run.daily.name[language];
    return language === "es"
      ? `Universo del ${day} de ORBI Energy Swarm, «${name}»: ${score} puntos. Hoy es el mismo para todos, ¿me superas?`
      : `ORBI Energy Swarm universe of ${day}, “${name}”: ${score} points. It is the same for everyone today, can you beat me?`;
  }
  if (run.summit !== undefined) {
    return language === "es"
      ? `Vencí a ${run.summit} de los ${SUMMIT_DUELS} jefes de la Cumbre de ORBI Energy Swarm con ${score} puntos. ¿Cuántos caen contigo?`
      : `I beat ${run.summit} of the ${SUMMIT_DUELS} bosses of the ORBI Energy Swarm Summit with ${score} points. How many can you beat?`;
  }
  if (run.realm) {
    const { name, steps, unit } = REALMS[run.realm.id];
    return language === "es"
      ? `${name.es}: ${run.realm.steps} de ${steps} ${unit.es} en ORBI Energy Swarm con ${score} puntos. ¿Hasta dónde llegas tú?`
      : `${name.en}: ${run.realm.steps} of ${steps} ${unit.en} in ORBI Energy Swarm with ${score} points. How far can you go?`;
  }
  if (run.universe) {
    const { name, code } = run.universe;
    return language === "es"
      ? `Encontré ${name} en ORBI Energy Swarm: sector ${run.sector}, ${score} puntos. Estas son sus coordenadas: ${code}`
      : `I found ${name} in ORBI Energy Swarm: sector ${run.sector}, ${score} points. These are its coordinates: ${code}`;
  }
  return language === "es"
    ? `Mi enjambre llegó al sector ${run.sector} de ORBI Energy Swarm con ${score} puntos. ¿Hasta dónde llega el tuyo?`
    : `My swarm reached sector ${run.sector} in ORBI Energy Swarm with ${score} points. How far can yours go?`;
};

const load = (source: string): Promise<HTMLImageElement | null> => new Promise((resolve) => {
  const image = new Image();
  image.onload = () => resolve(image.naturalWidth > 0 ? image : null);
  image.onerror = () => resolve(null);
  image.src = `${import.meta.env.BASE_URL}${source}`;
});

const cover = (ctx: CanvasRenderingContext2D, image: HTMLImageElement) => {
  const scale = Math.max(SHARE_WIDTH / image.naturalWidth, SHARE_HEIGHT / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  ctx.drawImage(image, (SHARE_WIDTH - width) / 2, SHARE_HEIGHT - height, width, height);
};

const fit = (
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  weight: number, size: number, maxWidth: number,
) => {
  let fontSize = size;
  do {
    ctx.font = `${weight} ${fontSize}px Inter, system-ui, sans-serif`;
    fontSize -= 2;
  } while (ctx.measureText(text).width > maxWidth && fontSize > 14);
  ctx.fillText(text, x, y);
};

export const renderShareCard = async (
  run: ShareRun, language: "es" | "en",
): Promise<HTMLCanvasElement | null> => {
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_WIDTH;
  canvas.height = SHARE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const [energy, orbis, logo, ...layers] = await Promise.all([
    load(FORGED_ART_FILES.energy), load(FORGED_ART_FILES.orbis), load("ux12/orbi-energy-swarm-hud.svg"),
    ...run.backdrop.map((id) => load(FORGED_ART_FILES[id])),
  ]);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#050914";
  ctx.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT);
  for (const layer of layers) if (layer) cover(ctx, layer);
  const shade = ctx.createLinearGradient(0, 0, SHARE_WIDTH, 0);
  shade.addColorStop(0, "rgba(3,6,18,0.94)");
  shade.addColorStop(0.42, "rgba(3,6,18,0.72)");
  shade.addColorStop(0.75, "rgba(3,6,18,0.18)");
  shade.addColorStop(1, "rgba(3,6,18,0.3)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT);

  // ENERGY and the swarm, exactly the one that ended the run.
  const aura = ctx.createRadialGradient(CENTRE_X, CENTRE_Y, 30, CENTRE_X, CENTRE_Y, 330);
  aura.addColorStop(0, "rgba(253,224,71,0.42)");
  aura.addColorStop(0.45, "rgba(56,189,248,0.16)");
  aura.addColorStop(1, "rgba(56,189,248,0)");
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = aura;
  ctx.fillRect(CENTRE_X - 340, 0, 680, SHARE_HEIGHT);
  ctx.globalCompositeOperation = "source-over";
  const swarm = run.swarm.slice(0, SHARE_MAX_ORBS);
  const spots = layoutShareSwarm(run.formation, swarm.length);
  const half = swarm.length > 12 ? 48 : 58;
  const levelMark = language === "es" ? "N" : "L";
  ctx.lineCap = "round";
  swarm.forEach((orb, index) => {
    const { x, y } = spots[index];
    ctx.strokeStyle = orb.color;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(CENTRE_X + (x - CENTRE_X) * 0.42, CENTRE_Y + (y - CENTRE_Y) * 0.42);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  if (energy) {
    ctx.drawImage(energy, CENTRE_X - ENERGY_SIZE / 2, CENTRE_Y - ENERGY_SIZE / 2, ENERGY_SIZE, ENERGY_SIZE);
  }
  swarm.forEach((orb, index) => {
    const { x, y } = spots[index];
    drawGlow(ctx, x, y, half * 1.5, orb.color, 0.75);
    const row = FORGED_ORBI_ROWS[orb.energyId];
    if (!orbis || row === undefined) return;
    const stage = Math.max(0, Math.min(3, Math.floor(orb.stage) - 1));
    for (const column of [stage, 4]) {
      ctx.drawImage(orbis, column * 160, row * 160, 160, 160, x - half, y - half, half * 2, half * 2);
    }
    ctx.textAlign = "center";
    ctx.font = "900 19px Inter, system-ui, sans-serif";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(3,6,18,0.95)";
    ctx.strokeText(`${levelMark}${orb.level}`, x, y + half * 0.98);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`${levelMark}${orb.level}`, x, y + half * 0.98);
  });

  // The run in four lines.
  const es = language === "es";
  ctx.textAlign = "left";
  if (logo) ctx.drawImage(logo, 52, 44, 316, 80);
  ctx.fillStyle = run.victory || run.cameHome ? "#6ee7b7" : "#fda4af";
  fit(ctx, run.victory ? (es ? "Red purificada" : "Grid purified")
    : run.cameHome ? (es ? "Volví a casa con la carga" : "I came home with the cargo")
    : (es ? "Mi enjambre resistió hasta aquí" : "My swarm held until here"), 60, 206, 700, 27, 430);
  ctx.fillStyle = "#ffffff";
  fit(ctx, run.realm ? `${run.realm.steps} ${es ? "de" : "of"} ${REALMS[run.realm.id].steps} ${REALMS[run.realm.id].unit[language]}` : run.summit === undefined ? `Sector ${run.sector}` : es ? `${run.summit} de ${SUMMIT_DUELS} jefes` : `${run.summit} of ${SUMMIT_DUELS} bosses`, 58, 296, 900, 92, 430);
  ctx.fillStyle = "#93c5fd";
  fit(ctx, run.daily ? `${dayLabel(run.daily.key, language)} · ${run.daily.name[language]}` : run.worldName, 60, 338, 700, 28, 430);
  ctx.fillStyle = "#fde047";
  fit(ctx, Math.round(run.score).toLocaleString(es ? "es-CL" : "en-US"), 58, 432, 900, 68, 430);
  ctx.fillStyle = "#e2e8f0";
  fit(ctx, run.newRecord ? (es ? "puntos, récord nuevo" : "points, new record") : (es ? "puntos" : "points"),
    60, 466, 600, 24, 430);
  ctx.fillStyle = "#cbd5e1";
  fit(ctx, `${run.swarm.length} ORBI · ${run.formationName}${run.missions > 0
    ? ` · ${run.missions} ${es ? (run.missions === 1 ? "misión" : "misiones") : (run.missions === 1 ? "mission" : "missions")}` : ""}`, 60, 520, 600, 24, 430);
  ctx.fillStyle = "#7dd3fc";
  fit(ctx, SHARE_URL.replace(/^https:\/\/|\/$/g, ""), 60, 580, 700, 22, 430);
  return canvas;
};
