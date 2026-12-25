import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { calculateSwarmOffset } from "./formations";
import { FormationType, type OrbiEnergyId, type OrbiMember } from "./types";

/**
 * ES-14F — your last defeat comes back. The swarm you lost with returns
 * corrupted, in the formation you used most, near the sector where you fell.
 * Beating it frees its strongest ORBI and closes that story.
 */
export interface EchoOrb { energyId: OrbiEnergyId; level: number }
export interface EchoRecord {
  version: 1;
  orbs: EchoOrb[];
  formation: FormationType;
  sector: number;
  score: number;
}
export const ECHO_STORAGE_KEY = "orbi_energy_swarm_echo_v1";
export const ECHO_MIN_ORBS = 3;
export const ECHO_MAX_ORBS = 9;

const ENERGIES: readonly string[] = [
  "FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM"];

export const createEchoRecord = (
  swarm: readonly Pick<OrbiMember, "energyId" | "level">[],
  formation: FormationType, sector: number, score: number,
): EchoRecord | null => {
  const orbs = swarm
    .filter((member): member is { energyId: OrbiEnergyId; level: number } =>
      member.energyId !== undefined && ENERGIES.includes(member.energyId))
    .map(({ energyId, level }) => ({ energyId, level: Math.max(1, Math.min(8, Math.round(level))) }))
    .sort((a, b) => b.level - a.level)
    .slice(0, ECHO_MAX_ORBS);
  if (orbs.length < ECHO_MIN_ORBS || sector < 2) return null;
  return { version: 1, orbs, formation, sector: Math.floor(sector), score: Math.max(0, Math.round(score)) };
};

/** Anything unexpected in storage simply means there is no echo. */
export const parseEchoRecord = (raw: string | null): EchoRecord | null => {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<EchoRecord>;
    if (value.version !== 1 || !Array.isArray(value.orbs) ||
        !Object.values(FormationType).includes(value.formation as FormationType) ||
        !Number.isFinite(value.sector)) return null;
    return createEchoRecord(value.orbs.filter((orb) => orb && Number.isFinite(orb.level)),
      value.formation as FormationType, value.sector as number, Number(value.score) || 0);
  } catch {
    return null;
  }
};

export const loadEchoRecord = (): EchoRecord | null => {
  try { return parseEchoRecord(localStorage.getItem(ECHO_STORAGE_KEY)); } catch { return null; }
};
export const saveEchoRecord = (record: EchoRecord | null): void => {
  try {
    if (record) localStorage.setItem(ECHO_STORAGE_KEY, JSON.stringify(record));
    else localStorage.removeItem(ECHO_STORAGE_KEY);
  } catch { /* private mode: the echo lives only in this run */ }
};

/** Where it waits: close to the place of the defeat, never on a boss sector. */
export const echoSectorFor = (record: EchoRecord, infinite: boolean): number =>
  infinite ? Math.max(12, Math.min(14, record.sector)) : Math.max(3, Math.min(9, record.sector));

export type EchoPhase = "DUEL" | "WINDUP" | "DASH" | "REEL";
export interface EchoState {
  record: EchoRecord;
  phase: EchoPhase;
  timerMs: number;
  dashX: number;
  dashY: number;
  spin: 1 | -1;
  /** Orbs still fighting for it; they fall away with its health. */
  alive: number;
  volleyMs: number;
  nextOrb: number;
}
export const ECHO_DUEL_MS = 4_400;
export const ECHO_WINDUP_MS = 850;
export const ECHO_DASH_MS = 400;
export const ECHO_REEL_MS = 1_900;
export const ECHO_DASH_SPEED = 8.4;
export const ECHO_REEL_DAMAGE = 1.6;
const ECHO_RANGE = 205;

export const createEcho = (record: EchoRecord): EchoState => ({
  record, phase: "DUEL", timerMs: ECHO_DUEL_MS, dashX: 0, dashY: 0, spin: 1,
  alive: record.orbs.length, volleyMs: 900, nextOrb: 0,
});

type Point = { x: number; y: number };
export interface EchoStep extends Point {
  windup: boolean;
  dashed: boolean;
  /** Index of the orb that fires this step. */
  fire: number | null;
}

const clampX = (x: number) => Math.max(34, Math.min(WORLD_WIDTH - 34, x));
const clampY = (y: number) => Math.max(34, Math.min(WORLD_HEIGHT - 34, y));

export const stepEcho = (
  state: EchoState, self: Point, player: Point, deltaMs: number, speed: number,
): EchoStep => {
  const frames = deltaMs / 16.6;
  const step: EchoStep = { x: self.x, y: self.y, windup: false, dashed: false, fire: null };
  const dx = player.x - self.x;
  const dy = player.y - self.y;
  const distance = Math.hypot(dx, dy) || 1;
  state.timerMs -= deltaMs;
  if (state.phase === "DUEL") {
    const radial = Math.max(-1, Math.min(1, (distance - ECHO_RANGE) / 70));
    step.x = clampX(self.x + ((dx / distance) * radial - (dy / distance) * 0.85 * state.spin) * speed * frames);
    step.y = clampY(self.y + ((dy / distance) * radial + (dx / distance) * 0.85 * state.spin) * speed * frames);
    if (state.timerMs <= 0) {
      state.phase = "WINDUP";
      state.timerMs = ECHO_WINDUP_MS;
      state.dashX = dx / distance;
      state.dashY = dy / distance;
      step.windup = true;
    }
  } else if (state.phase === "WINDUP" && state.timerMs <= 0) {
    state.phase = "DASH";
    state.timerMs = ECHO_DASH_MS;
    step.dashed = true;
  } else if (state.phase === "DASH") {
    step.x = clampX(self.x + state.dashX * ECHO_DASH_SPEED * frames);
    step.y = clampY(self.y + state.dashY * ECHO_DASH_SPEED * frames);
    if (state.timerMs <= 0) { state.phase = "REEL"; state.timerMs = ECHO_REEL_MS; }
  } else if (state.phase === "REEL" && state.timerMs <= 0) {
    state.phase = "DUEL";
    state.timerMs = ECHO_DUEL_MS;
    state.spin = state.spin === 1 ? -1 : 1;
  }
  if ((state.phase === "DUEL" || state.phase === "WINDUP") && state.alive > 0) {
    state.volleyMs -= deltaMs;
    if (state.volleyMs <= 0) {
      // Fewer orbs, slower fire: every one you free is a real relief.
      state.volleyMs = 2_700 / (state.alive + 1.5);
      state.nextOrb = (state.nextOrb + 1) % state.alive;
      step.fire = state.nextOrb;
    }
  }
  return step;
};

/** Orbs that must fall away at this health; returns the freed ones. */
export const shedEchoOrbs = (state: EchoState, healthRatio: number): EchoOrb[] => {
  const keep = Math.max(0, Math.min(state.record.orbs.length,
    Math.ceil(state.record.orbs.length * Math.max(0, healthRatio))));
  if (keep >= state.alive) return [];
  const freed = state.record.orbs.slice(keep, state.alive);
  state.alive = keep;
  return freed;
};

export const echoOrbPosition = (
  state: EchoState, index: number, self: Point, player: Point, timeMs: number,
): Point => {
  const offset = calculateSwarmOffset(state.record.formation, index, Math.max(1, state.alive),
    timeMs, Math.atan2(player.y - self.y, player.x - self.x));
  return { x: self.x + offset.x, y: self.y + offset.y };
};
