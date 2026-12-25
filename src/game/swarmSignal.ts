/**
 * ES-19C — SEÑAL Y VOCACIÓN.
 *
 * The pilot marks a point of space and the ORBI whose nature fits what is there
 * go by themselves: some light stars, some break, some strike, some bring what
 * lies around and some cover. Whoever leaves stops covering ENERGY until it is
 * back, so every signal has a price.
 *
 * Simulation only: no DOM and no Math.random. Damage leaves as ground strikes.
 */
import type { AnatomyEnemy, AnatomyHostileShot } from "./swarmAnatomy";
import type { MissionState } from "./sectorMissions";
import type { OrbiEnergyId } from "./types";
import type { GroundStrike } from "./worldLaws";

type Bilingual = Readonly<Record<"es" | "en", string>>;
export type Calling = "LIGHT" | "BREAK" | "STRIKE" | "FETCH" | "COVER";

export const CALLINGS: Readonly<Record<Calling, {
  verb: Bilingual; energies: readonly OrbiEnergyId[]; color: string;
}>> = {
  LIGHT: { verb: { es: "Encender", en: "Light it" }, energies: ["FOTON", "H2NOVA"], color: "#fde68a" },
  BREAK: { verb: { es: "Romper", en: "Break it" }, energies: ["KINETRIX", "TERMO"], color: "#fdba74" },
  STRIKE: { verb: { es: "Atacar", en: "Strike" }, energies: ["ATON", "KINETRIX", "TERMO"], color: "#fda4af" },
  FETCH: { verb: { es: "Traer", en: "Bring it" }, energies: ["MAGNE", "AERO"], color: "#c4b5fd" },
  COVER: { verb: { es: "Cubrir", en: "Cover" }, energies: ["HYDRO", "QUANTUM"], color: "#7dd3fc" },
};

export const SIGNAL_LIFE_MS = 6_000;
export const SIGNAL_CREW = 3;
export const SIGNAL_READ = 150;
/** Marking ENERGY itself calls everyone back. */
export const RECALL_REACH = 62;
export const WORK_REACH = 108;
export const VEIL_REACH = 92;
export const FETCH_REACH = 185;
/** ORBI work slower at a star or a cage than ENERGY itself. */
export const HELPER_SHARE = 0.6;

interface Point { x: number; y: number }
interface Member extends Point { id: string; energyId?: OrbiEnergyId; /** ES-25A: a Messenger goes wherever it is called. */ anyCalling?: boolean }
export interface SignalMark extends Point { calling: Calling; ageMs: number; idleMs: number; goal: { done: boolean } | null }
export interface SignalState {
  mark: SignalMark | null;
  crew: string[];
  tickMs: number;
  /** Signals answered in this run. */
  given: number;
  /** Crystals on their way to ENERGY. */
  carried: Point[];
}
export const createSignal = (): SignalState => ({ mark: null, crew: [], tickMs: 0, given: 0, carried: [] });

interface Scene {
  mission: MissionState | null;
  enemies: readonly AnatomyEnemy[];
  items: readonly (Point & { consumed?: boolean })[];
}
const gapTo = (body: Point, x: number, y: number) => Math.hypot(body.x - x, body.y - y);

/** What a point asks for: the closest thing to it decides, and an empty place asks for cover. */
export const readSignal = (x: number, y: number, scene: Scene): Pick<SignalMark, "calling" | "x" | "y" | "goal"> => {
  let best: Pick<SignalMark, "calling" | "x" | "y" | "goal"> = { calling: "COVER", x, y, goal: null };
  let gap = SIGNAL_READ;
  const offer = (calling: Calling, body: Point, lead: number, goal: { done: boolean } | null) => {
    const distance = Math.max(0, gapTo(body, x, y) - lead);
    if (distance >= gap) return;
    gap = distance;
    best = { calling, x: body.x, y: body.y, goal };
  };
  const { mission } = scene;
  if (mission?.outcome === "ACTIVE" && (mission.kind === "TOWERS" || mission.kind === "ZONES" || mission.kind === "CAGES")) {
    const now = mission.kind === "ZONES" ? mission.nodes.find((item) => !item.done) : null;
    for (const node of mission.nodes) {
      if (node.done || (now && node !== now)) continue;
      offer(mission.kind === "CAGES" ? "BREAK" : "LIGHT", node, 55, node);
    }
  }
  for (const enemy of scene.enemies) if (!enemy.isDead) offer("STRIKE", enemy, enemy.size + 12, null);
  for (const item of scene.items) if (!item.consumed) offer("FETCH", item, 0, null);
  return best;
};

export type SignalAnswer =
  | { kind: "SENT"; calling: Calling; crew: OrbiEnergyId[] }
  | { kind: "NOBODY"; calling: Calling }
  | { kind: "RECALL" };

export const giveSignal = (
  state: SignalState, x: number, y: number, pilot: Point, members: readonly Member[], scene: Scene,
): SignalAnswer => {
  if (gapTo(pilot, x, y) < RECALL_REACH) {
    state.mark = null;
    state.crew = [];
    return { kind: "RECALL" };
  }
  const read = readSignal(x, y, scene);
  const { energies } = CALLINGS[read.calling];
  const crew = members.filter((member) => member.energyId && (member.anyCalling || energies.includes(member.energyId)))
    .sort((a, b) => gapTo(a, read.x, read.y) - gapTo(b, read.x, read.y)).slice(0, SIGNAL_CREW);
  if (crew.length === 0) return { kind: "NOBODY", calling: read.calling };
  state.mark = { ...read, ageMs: 0, idleMs: 0 };
  state.crew = crew.map(({ id }) => id);
  state.tickMs = 0;
  state.given += 1;
  return { kind: "SENT", calling: read.calling, crew: crew.map(({ energyId }) => energyId!) };
};

const POST: Readonly<Record<Calling, number>> = { LIGHT: 66, BREAK: 52, STRIKE: 40, FETCH: 70, COVER: 54 };
/** Where a member of the crew has to be, or null when it is free to follow ENERGY. */
export const signalPost = (state: SignalState, id: string, timeMs: number): Point | null => {
  const place = state.crew.indexOf(id);
  if (place < 0 || !state.mark) return null;
  const angle = timeMs * 0.0024 + place / state.crew.length * Math.PI * 2;
  const reach = POST[state.mark.calling];
  return { x: state.mark.x + Math.cos(angle) * reach, y: state.mark.y + Math.sin(angle) * reach };
};
export const SIGNAL_FOLLOW = 0.13;
export const SIGNAL_MAX_STEP = 13;

export interface SignalInput {
  deltaMs: number;
  pilot: Point;
  members: readonly Member[];
  enemies: readonly AnatomyEnemy[];
  shots: readonly AnatomyHostileShot[];
  items: readonly (Point & { consumed?: boolean })[];
}
export interface SignalStep {
  strikes: GroundStrike[];
  /** Shots stopped by the veil. */
  stopped: Point[];
  /** ORBI working at a star or a cage. */
  helpers: Point[];
  ended: boolean;
}

export const stepSignal = (state: SignalState, input: SignalInput): SignalStep => {
  const step: SignalStep = { strikes: [], stopped: [], helpers: [], ended: false };
  const { deltaMs, pilot } = input;
  const frames = deltaMs / 16.6;
  // What was picked up keeps coming even if the crew is called elsewhere.
  state.carried = state.carried.filter((item: Point & { consumed?: boolean }) => {
    const gap = gapTo(item, pilot.x, pilot.y);
    if (item.consumed || gap < 30 || !input.items.includes(item)) return false;
    item.x += (pilot.x - item.x) / gap * Math.min(gap, 7.5 * frames);
    item.y += (pilot.y - item.y) / gap * Math.min(gap, 7.5 * frames);
    return true;
  });
  const { mark } = state;
  if (!mark || deltaMs <= 0) return step;
  mark.ageMs += deltaMs;
  state.crew = state.crew.filter((id) => input.members.some((member) => member.id === id));
  const there = input.members.filter((member) =>
    state.crew.includes(member.id) && gapTo(member, mark.x, mark.y) < WORK_REACH);
  let busy = true;
  if (mark.calling === "LIGHT" || mark.calling === "BREAK") {
    if (mark.goal?.done) mark.ageMs = SIGNAL_LIFE_MS;
    if (there.length > 0) step.helpers.push({ x: mark.x, y: mark.y });
  } else if (mark.calling === "STRIKE") {
    let prey: AnatomyEnemy | null = null;
    let gap = 210;
    for (const enemy of input.enemies) {
      const distance = enemy.isDead ? Infinity : gapTo(enemy, mark.x, mark.y);
      if (distance < gap) { gap = distance; prey = enemy; }
    }
    busy = prey !== null;
    if (prey && gap > 1) {
      const pace = Math.min(gap, 3.4 * frames);
      mark.x += (prey.x - mark.x) / gap * pace;
      mark.y += (prey.y - mark.y) / gap * pace;
    }
    state.tickMs -= deltaMs;
    if (prey && there.length > 0 && state.tickMs <= 0) {
      state.tickMs = 520;
      step.strikes.push({ kind: "ANATOMY", x: mark.x, y: mark.y, halfWidth: 54, halfHeight: 54,
        damage: 2 + 2 * there.length, healthShare: 0.034 * there.length, playerDamage: 0 });
    }
  } else if (mark.calling === "FETCH") {
    const near = input.items.filter((item) => !item.consumed && gapTo(item, mark.x, mark.y) < FETCH_REACH &&
      !state.carried.includes(item));
    if (there.length > 0) state.carried.push(...near);
    busy = near.length > 0;
  } else if (there.length > 0) {
    state.tickMs -= deltaMs;
    for (const shot of input.shots) {
      if (state.tickMs > 0) break;
      if (shot.fromPlayer || shot.life <= 0 || gapTo(shot, mark.x, mark.y) > VEIL_REACH) continue;
      shot.life = 0;
      state.tickMs = 260 / there.length;
      step.stopped.push({ x: shot.x, y: shot.y });
    }
    for (const enemy of input.enemies) {
      if (!enemy.isDead && gapTo(enemy, mark.x, mark.y) < VEIL_REACH) enemy.slowTimer = Math.max(enemy.slowTimer ?? 0, 260);
    }
  }
  mark.idleMs = busy ? 0 : mark.idleMs + deltaMs;
  if (mark.ageMs >= SIGNAL_LIFE_MS || mark.idleMs > 900 || state.crew.length === 0) {
    state.mark = null;
    state.crew = [];
    step.ended = true;
  }
  return step;
};

const SIGNAL_KEY = "orbi_energy_swarm_signal_v1";
/** Once the pilot has given a signal, the hint never comes back. */
export const knowsSignal = (): boolean => {
  try { return localStorage.getItem(SIGNAL_KEY) !== null; } catch { return false; }
};
export const rememberSignal = (): void => {
  try { localStorage.setItem(SIGNAL_KEY, "1"); } catch { /* private mode */ }
};
