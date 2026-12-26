/**
 * ES-14C — original art modelled for ORBI (sources in art/blender) and its
 * loader. Images load once and lazily; until one is ready every caller keeps
 * drawing its historical Canvas2D geometry, so nothing depends on the network.
 */
const FILES = {
  energy: "assets/forged/energy.webp",
  energyPoses: "assets/forged/energy-poses.webp",
  laws: "assets/forged/laws.webp",
  clouds: "assets/forged/clouds.webp",
  living: "assets/forged/living.webp",
  food: "assets/forged/food.webp",
  missions: "assets/forged/missions.webp",
  relics: "assets/forged/relics.webp",
  orbis: "assets/forged/orbis.webp",
  foes: "assets/forged/foes.webp",
  bosses: "assets/forged/bosses.webp",
  planets: "assets/forged/planets.webp",
  ferrumFar: "assets/forged/ferrum-far.webp",
  ferrumMid: "assets/forged/ferrum-mid.webp",
  ferrumNear: "assets/forged/ferrum-near.webp",
  pyraFar: "assets/forged/pyra-far.webp",
  pyraMid: "assets/forged/pyra-mid.webp",
  pyraNear: "assets/forged/pyra-near.webp",
  pyraLandmarks: "assets/forged/pyra-landmarks.webp",
  space_SOLAR_PLAINS: "assets/forged/space-solar-plains.webp",
  space_DEEP_WATER: "assets/forged/space-deep-water.webp",
  space_CYBER_VOID: "assets/forged/space-cyber-void.webp",
  space_ACID_SWAMP: "assets/forged/space-acid-swamp.webp",
  space_MAGMA_CHAMBER: "assets/forged/space-magma-chamber.webp",
  space_QUANTUM_NEXUS: "assets/forged/space-quantum-nexus.webp",
  // ES-24B: only a screen held upright ever asks for these.
  ascent_SOLAR_PLAINS: "assets/forged/ascent-solar-plains.webp",
  ascent_DEEP_WATER: "assets/forged/ascent-deep-water.webp",
  ascent_CYBER_VOID: "assets/forged/ascent-cyber-void.webp",
  ascent_ACID_SWAMP: "assets/forged/ascent-acid-swamp.webp",
  ascent_MAGMA_CHAMBER: "assets/forged/ascent-magma-chamber.webp",
  ascent_QUANTUM_NEXUS: "assets/forged/ascent-quantum-nexus.webp",
  ascent_ASTERIA: "assets/forged/ascent-asteria.webp",
  ascent_FERRUM: "assets/forged/ascent-ferrum.webp",
  ascent_PYRA: "assets/forged/ascent-pyra.webp",
  ascentIslands: "assets/forged/ascent-islands.webp",
  ascentFoundry: "assets/forged/ascent-foundry.webp",
  ascentRocks: "assets/forged/ascent-rocks.webp",
  // ES-28: the skies and the things of the worlds with rules of their own, asked for one at a time.
  realmNula: "assets/forged/realm-nula.webp",
  realmCentral: "assets/forged/realm-central.webp",
  realmThings: "assets/forged/realm-things.webp",
  realmFoes: "assets/forged/realm-foes.webp",
  // ES-29: a sea that comes and goes, and a world that is one single body.
  realmMarea: "assets/forged/realm-marea.webp",
  realmSea: "assets/forged/realm-sea.webp",
  realmTide: "assets/forged/realm-tide.webp",
  realmSimbia: "assets/forged/realm-simbia.webp",
  realmSymbia: "assets/forged/realm-symbia.webp",
  // ES-27: the two bosses of the duels, asked for when their duel comes.
  duels: "assets/forged/duels.webp",
  // ES-25C: the Nexus, asleep and awake, and the worlds seen from it.
  nexusOff: "assets/forged/nexus-off.webp",
  nexusOn: "assets/forged/nexus-on.webp",
  worldAsteria: "assets/forged/worlds/asteria.webp",
  worldFerrum: "assets/forged/worlds/ferrum.webp",
  worldPyra: "assets/forged/worlds/pyra.webp",
} as const;

export type ForgedArtId = keyof typeof FILES;
export const FORGED_ART_FILES: Readonly<Record<ForgedArtId, string>> = FILES;

interface ArtEntry { image: HTMLImageElement; ready: boolean; failed: boolean; onFailure: (() => void)[] }
const cache = new Map<ForgedArtId, ArtEntry>();

/** The decoded image, or null while it loads, if it failed, or outside a browser. */
export const getForgedArt = (id: ForgedArtId): HTMLImageElement | null => {
  const known = cache.get(id);
  if (known) return known.ready ? known.image : null;
  if (typeof Image === "undefined") return null;
  const image = new Image();
  const entry: ArtEntry = { image, ready: false, failed: false, onFailure: [] };
  const fail = () => { entry.failed = true; entry.onFailure.splice(0).forEach((act) => act()); };
  cache.set(id, entry);
  image.decoding = "async";
  image.onload = () => { entry.ready = image.naturalWidth > 0; if (!entry.ready) fail(); };
  image.onerror = fail;
  image.src = `${import.meta.env.BASE_URL}${FILES[id]}`;
  return null;
};

/** Still on its way: neither here nor given up. */
export const isForgedArtArriving = (ids: readonly ForgedArtId[]): boolean =>
  ids.some((id) => cache.get(id)?.ready === false) &&
  !ids.some((id) => cache.get(id)?.failed);

/** Loads one sheet and acts only if it cannot be had. */
export const orElse = (id: ForgedArtId, act: () => void): void => {
  getForgedArt(id);
  const entry = cache.get(id);
  if (!entry || entry.failed) act();
  else if (!entry.ready) entry.onFailure.push(act);
};

export const prewarmForgedArt = (ids: readonly ForgedArtId[]): void => {
  for (const id of ids) getForgedArt(id);
};

const tints = new Map<string, HTMLCanvasElement>();

/** One cell of an atlas in another colour, painted once and kept. White art takes the colour with "multiply". */
export const getTintedCell = (
  id: ForgedArtId, cell: readonly [number, number, number, number], color: string, strength = 1,
  mode: "color" | "multiply" = "color",
): HTMLCanvasElement | null => {
  const key = `${id}/${cell.join()}/${color}/${strength}/${mode}`;
  const known = tints.get(key);
  if (known) return known;
  const art = getForgedArt(id);
  if (!art || typeof document === "undefined") return null;
  const [sx, sy, sw, sh] = cell;
  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(art, sx, sy, sw, sh, 0, 0, sw, sh);
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = strength;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, sw, sh);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(art, sx, sy, sw, sh, 0, 0, sw, sh);
  if (tints.size > 36) tints.clear();
  tints.set(key, canvas);
  return canvas;
};

const GLOW_SIZE = 64;
const MAX_GLOWS = 96;
const glows = new Map<string, HTMLCanvasElement>();

const getGlow = (color: string): HTMLCanvasElement | null => {
  const known = glows.get(color);
  if (known) return known;
  if (typeof document === "undefined" || !color.startsWith("#")) return null;
  if (glows.size >= MAX_GLOWS) glows.clear();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = GLOW_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const half = GLOW_SIZE / 2;
  const base = color.length >= 7 ? color.slice(0, 7) : color;
  const wide = base.length === 7;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, wide ? `${base}d0` : base);
  gradient.addColorStop(0.3, wide ? `${base}66` : base);
  gradient.addColorStop(0.65, wide ? `${base}1c` : base);
  gradient.addColorStop(1, wide ? `${base}00` : "rgba(0,0,0,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
  glows.set(color, canvas);
  return canvas;
};

/**
 * Additive light. Replaces `shadowBlur`, whose cost grows with every pixel of
 * the canvas, with one small cached image. Returns false when unavailable.
 */
export const drawGlow = (
  ctx: CanvasRenderingContext2D, x: number, y: number,
  radius: number, color: string, alpha = 1,
): boolean => {
  const glow = getGlow(color);
  if (!glow) return false;
  const previousAlpha = ctx.globalAlpha;
  const previousMode = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = previousAlpha * alpha;
  ctx.drawImage(glow, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = previousAlpha;
  ctx.globalCompositeOperation = previousMode;
  return true;
};
