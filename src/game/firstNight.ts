import { clearOfRadar } from "./hudClearance";
import { isTallWorld, WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { drawGlow } from "./forgedArt";

/**
 * ES-14H — the story's first minute, shown once to every pilot. The grid went dark, three lights
 * are left out there, and each one recruited gives the world its colour back.
 * It teaches moving and recruiting before anything hostile arrives.
 */
type Bilingual = Readonly<Record<"es" | "en", string>>;
export type FirstNightBeat = "DARK" | "SEEK" | "ONE" | "TWO" | "DAWN" | "OVER";
export interface FirstNightState {
  beat: FirstNightBeat;
  ageMs: number;
  beatMs: number;
  /** 0 is the blackout, 1 is the world as always. */
  light: number;
  startSwarm: number;
}
export const FIRST_NIGHT_KEY = "orbi_energy_swarm_first_night_v1";
export const FIRST_NIGHT_LIGHTS = 3;
export const DARK_MS = 2_600;
export const DAWN_MS = 2_400;
/** Nobody is kept waiting: past this the sector starts on its own. */
export const FIRST_NIGHT_LIMIT_MS = 24_000;

const STORY: Readonly<Record<Exclude<FirstNightBeat, "OVER">, Bilingual>> = {
  DARK: { es: "Esta noche se apagó toda la red.", en: "Tonight the whole grid went dark." },
  SEEK: { es: "Quedan tres luces allá afuera. Ve por ellas.", en: "Three lights are left out there. Go get them." },
  ONE: { es: "Ya no estás solo.", en: "You are not alone anymore." },
  TWO: { es: "Juntos alumbran más.", en: "Together they shine brighter." },
  DAWN: { es: "Esto ya es un enjambre.", en: "Now this is a swarm." },
};
const HINT_KEYS: Bilingual = { es: "Muévete con WASD o las flechas", en: "Move with WASD or the arrow keys" };
const HINT_TOUCH: Bilingual = { es: "Desliza el control de la izquierda para moverte", en: "Slide the left control to move" };

export const hasSeenFirstNight = (): boolean => {
  try { return localStorage.getItem(FIRST_NIGHT_KEY) !== null; } catch { return true; }
};
export const rememberFirstNight = (): void => {
  try { localStorage.setItem(FIRST_NIGHT_KEY, "1"); } catch { /* private mode */ }
};

export const createFirstNight = (startSwarm: number): FirstNightState => ({
  beat: "DARK", ageMs: 0, beatMs: 0, light: 0, startSwarm,
});

/** Three lights around ENERGY, near enough to be seen in the dark. */
export const placeFirstLights = (x: number, y: number): { x: number; y: number }[] =>
  [-0.35, Math.PI + 0.35, Math.PI / 2].map((angle, index) => ({
    x: Math.max(60, Math.min(WORLD_WIDTH - 60, x + Math.cos(angle) * (index === 2 ? 200 : isTallWorld() ? 150 : 340))),
    y: Math.max(60, Math.min(WORLD_HEIGHT - 60, y + Math.sin(angle) * (index === 2 ? 185 : isTallWorld() ? 420 : 190))),
  }));

/** Returns the beat that just began, if any. */
export const stepFirstNight = (
  state: FirstNightState, swarmSize: number, deltaMs: number,
): FirstNightBeat | null => {
  if (state.beat === "OVER") return null;
  state.ageMs += deltaMs;
  state.beatMs += deltaMs;
  const freed = Math.max(0, swarmSize - state.startSwarm);
  const goal = state.beat === "DAWN" ? 1 : Math.min(0.66, freed * 0.24);
  state.light += (goal - state.light) * Math.min(1, deltaMs / 520);
  let next: FirstNightBeat = state.beat;
  if (state.beat === "DARK") {
    if (state.beatMs >= DARK_MS) next = "SEEK";
  } else if (state.beat === "DAWN") {
    if (state.beatMs >= DAWN_MS) next = "OVER";
  } else if (freed >= FIRST_NIGHT_LIGHTS || state.ageMs >= FIRST_NIGHT_LIMIT_MS) next = "DAWN";
  else if (freed === 2) next = "TWO";
  else if (freed === 1) next = "ONE";
  if (next === state.beat) return null;
  state.beat = next;
  state.beatMs = 0;
  if (next === "OVER") state.light = 1;
  return next;
};

/** While it lasts no hostile arrives. */
export const holdsFirstSector = (state: FirstNightState | null): boolean =>
  state !== null && state.beat !== "OVER";

/** A new pilot takes less damage in the first three sectors, then none is spared. */
const NEWCOMER_DAMAGE = [0.45, 0.6, 0.8] as const;
export const projectNewcomerDamage = (bestWave: number, sector: number): number =>
  bestWave >= 4 ? 1 : NEWCOMER_DAMAGE[sector - 1] ?? 1;

export const drawFirstNightShade = (
  ctx: CanvasRenderingContext2D, state: FirstNightState, x: number, y: number,
  view: { left: number; top: number; right: number; bottom: number },
  lights: readonly { x: number; y: number }[], time: number,
): void => {
  const dark = 1 - state.light;
  if (dark <= 0.01) return;
  const reach = 210 + state.light * 900;
  const shade = ctx.createRadialGradient(x, y, 24 + state.light * 260, x, y, reach);
  shade.addColorStop(0, "rgba(2,4,14,0)");
  shade.addColorStop(0.55, `rgba(2,4,14,${(0.62 * dark).toFixed(3)})`);
  shade.addColorStop(1, `rgba(2,4,14,${(0.95 * Math.min(1, dark * 1.15)).toFixed(3)})`);
  ctx.save();
  ctx.fillStyle = shade;
  ctx.fillRect(view.left - 60, view.top - 60, view.right - view.left + 120, view.bottom - view.top + 120);
  // Each lost light calls from the dark.
  lights.forEach((light, index) => {
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.004 + index * 2);
    drawGlow(ctx, light.x, light.y, 92 + pulse * 26, "#7dd3fc", 0.75 * Math.min(1, dark * 1.4));
    drawGlow(ctx, light.x, light.y, 34, "#ffffff", 0.7);
    ctx.globalAlpha = (1 - pulse) * 0.6;
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(light.x, light.y, 22 + pulse * 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  ctx.restore();
};

export const drawFirstNightWords = (
  ctx: CanvasRenderingContext2D, state: FirstNightState,
  view: { left: number; top: number; right: number; bottom: number },
  language: "es" | "en", touch: boolean, radar = 0,
): void => {
  if (state.beat === "OVER") return;
  const fade = Math.min(1, state.beatMs / 420) *
    (state.beat === "DAWN" ? Math.min(1, (DAWN_MS - state.beatMs) / 500) : 1);
  const x = (view.left + view.right) / 2;
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(2,4,14,0.9)";
  ctx.lineWidth = 7;
  ctx.font = "800 24px Inter, system-ui, sans-serif";
  // An almost square window is narrower than the longest line.
  const room = (view.right - view.left) * 0.94;
  const fit = Math.min(1, room / Math.max(1, ctx.measureText(STORY[state.beat][language]).width));
  ctx.font = `800 ${(24 * fit).toFixed(1)}px Inter, system-ui, sans-serif`;
  const y = clearOfRadar(view, radar, x, view.top + (view.bottom - view.top) * 0.2,
    ctx.measureText(STORY[state.beat][language]).width / 2, 24, 32);
  ctx.strokeText(STORY[state.beat][language], x, y);
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(STORY[state.beat][language], x, y);
  if (state.beat === "SEEK") {
    const hint = (touch ? HINT_TOUCH : HINT_KEYS)[language];
    ctx.font = "600 15px Inter, system-ui, sans-serif";
    ctx.lineWidth = 5;
    ctx.strokeText(hint, x, y + 26);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillText(hint, x, y + 26);
  }
  ctx.restore();
};
