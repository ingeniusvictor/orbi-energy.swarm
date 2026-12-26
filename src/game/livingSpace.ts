/**
 * ES-23A — ESPACIO VIVO.
 *
 * Space remembers. What the swarm throws stays behind for a few seconds as thin
 * gas: HYDRO leaves mist, TERMO and ATON leave fire, FOTON, MAGNE and QUANTUM
 * leave charge, and the wind of AERO turns mist into frost. Each gas changes what
 * happens inside it, and two of them meeting do something neither does alone.
 *
 * One coarse grid of 40 × 24 cells covers the whole arena. It thinks ten times a
 * second, never more. No DOM and no Math.random: damage leaves as impacts and the
 * engine resolves them in its usual pipeline.
 */
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import type { OrbiEnergyId } from "./types";

type Bilingual = Readonly<Record<"es" | "en", string>>;
const say = (es: string, en: string): Bilingual => ({ es, en });

export const SPACE_CELL = 40;
/** 40 × 24, or 24 × 40 with the arena standing up: always the same 960 cells. */
export let SPACE_COLS = WORLD_WIDTH / SPACE_CELL;
export let SPACE_ROWS = WORLD_HEIGHT / SPACE_CELL;
export const SPACE_CELLS = SPACE_COLS * SPACE_ROWS;
export const SPACE_TICK_MS = 100;

export const GASES = ["NONE", "MIST", "FROST", "FIRE", "CHARGE"] as const;
export type Gas = Exclude<typeof GASES[number], "NONE">;
const NONE = 0, MIST = 1, FROST = 2, FIRE = 3, CHARGE = 4;

export const GAS_TEXT: Readonly<Record<Gas, { name: Bilingual; rule: Bilingual; color: string }>> = {
  MIST: { name: say("Bruma", "Mist"), color: "#8fd3ff",
    rule: say("Los disparos enemigos la cruzan a media velocidad", "Enemy shots cross it at half speed") },
  FROST: { name: say("Escarcha", "Frost"), color: "#d6f6ff",
    rule: say("Los enemigos avanzan lentos dentro de ella", "Enemies move slowly inside it") },
  FIRE: { name: say("Fuego estelar", "Star fire"), color: "#ff8a3c",
    rule: say("Quema a los enemigos que la pisan", "Burns the enemies that enter it") },
  CHARGE: { name: say("Gas cargado", "Charged gas"), color: "#b79bff",
    rule: say("Los enemigos reciben más daño y tu Dash vuelve antes", "Enemies take more damage and your Dash comes back sooner") },
};

export type SpaceMixId = "DISCHARGE" | "FREEZE" | "WILDFIRE" | "BLAST" | "SHATTER";
export interface SpaceMix {
  id: SpaceMixId;
  /** The gas that is there and one energy that sets it off. */
  gas: Gas;
  with: readonly OrbiEnergyId[];
  name: Bilingual;
  effect: Bilingual;
  color: string;
  restMs: number;
}
export const SPACE_MIXES: readonly SpaceMix[] = [
  { id: "DISCHARGE", gas: "MIST", with: ["FOTON", "MAGNE", "QUANTUM"], color: "#c4b5fd", restMs: 1_600,
    name: say("Descarga", "Discharge"), effect: say("El rayo recorre toda la bruma y golpea a cuantos estén dentro", "Lightning runs through all the mist and strikes everyone inside") },
  { id: "FREEZE", gas: "MIST", with: ["AERO"], color: "#d6f6ff", restMs: 1_600,
    name: say("Helada", "Cold snap"), effect: say("El viento congela la bruma y la vuelve escarcha", "The wind freezes the mist and turns it to frost") },
  { id: "WILDFIRE", gas: "FIRE", with: ["AERO"], color: "#ffb45c", restMs: 2_400,
    name: say("Fuego avivado", "Fanned fire"), effect: say("El viento extiende el fuego hacia todos lados", "The wind spreads the fire in every direction") },
  { id: "BLAST", gas: "FIRE", with: ["H2NOVA"], color: "#ffd08a", restMs: 1_800,
    name: say("Estallido de hidrógeno", "Hydrogen blast"), effect: say("Todo el fuego estalla de una vez", "All the fire blows up at once") },
  { id: "SHATTER", gas: "FROST", with: ["KINETRIX"], color: "#eafcff", restMs: 1_800,
    name: say("Esquirlas de hielo", "Ice shards"), effect: say("El golpe rompe la escarcha y las esquirlas hieren a todos", "The blow breaks the frost and its shards wound everyone") },
];
export const MIX_BY_ID: ReadonlyMap<SpaceMixId, SpaceMix> = new Map(SPACE_MIXES.map((mix) => [mix.id, mix]));

/** The gas each energy leaves. The others only act on what is already there. */
const LEAVES: Readonly<Partial<Record<OrbiEnergyId, number>>> = {
  HYDRO: MIST, TERMO: FIRE, ATON: FIRE, FOTON: CHARGE, MAGNE: CHARGE, QUANTUM: CHARGE,
};
/** Enough gas in one place to be seen and to do something. */
export const SOAK_ACTIVE = 0.5;
const SOAK_TOP = 1.3, SOAK_HIT = 0.4, SOAK_NEAR = 0.18;
/** After the last touch, a cell forgets. Everything is gone well before eight seconds. */
export const GAS_LIFE_MS = 6_500;
export const GAS_FADE_MS = 1_500;
const PATCH_MAX = 110;
const BURN_EVERY = 5;

export interface SpaceEvent { mix: SpaceMix; x: number; y: number; cells: number[]; ageMs: number }
export interface LivingSpace {
  kind: Uint8Array;
  soak: Float32Array;
  leftMs: Float32Array;
  /** Cells that can be seen, by gas. */
  count: [number, number, number, number, number];
  clockMs: number;
  tick: number;
  rest: Partial<Record<SpaceMixId, number>>;
  /** Set off since the last step; they strike in the next one. */
  pending: SpaceEvent[];
  /** Still being drawn. */
  recent: SpaceEvent[];
  /** Grows with every tick, so the drawing knows when to paint again. */
  version: number;
}
export const createLivingSpace = (): LivingSpace => {
  SPACE_COLS = WORLD_WIDTH / SPACE_CELL;
  SPACE_ROWS = WORLD_HEIGHT / SPACE_CELL;
  return {
  kind: new Uint8Array(SPACE_CELLS), soak: new Float32Array(SPACE_CELLS), leftMs: new Float32Array(SPACE_CELLS),
  count: [SPACE_CELLS, 0, 0, 0, 0], clockMs: 0, tick: 0, rest: {}, pending: [], recent: [], version: 0,
};
};

export const cellAt = (x: number, y: number): number => {
  const col = Math.floor(x / SPACE_CELL), row = Math.floor(y / SPACE_CELL);
  return col < 0 || row < 0 || col >= SPACE_COLS || row >= SPACE_ROWS ? -1 : row * SPACE_COLS + col;
};
const isActive = (space: LivingSpace, cell: number) => space.kind[cell] !== NONE && space.soak[cell] >= SOAK_ACTIVE;
export const gasAt = (space: LivingSpace, x: number, y: number): Gas | null => {
  const cell = cellAt(x, y);
  return cell >= 0 && isActive(space, cell) ? GASES[space.kind[cell]] as Gas : null;
};
/** How present a cell is, from 0 to 1. */
export const gasStrength = (space: LivingSpace, cell: number): number =>
  isActive(space, cell) ? Math.min(1, space.leftMs[cell] / GAS_FADE_MS) : 0;

const clear = (space: LivingSpace, cell: number) => { space.kind[cell] = NONE; space.soak[cell] = 0; space.leftMs[cell] = 0; };
const around = (cell: number, visit: (near: number) => void) => {
  const col = cell % SPACE_COLS, row = (cell - col) / SPACE_COLS;
  for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
    if ((dx || dy) && col + dx >= 0 && col + dx < SPACE_COLS && row + dy >= 0 && row + dy < SPACE_ROWS) {
      visit((row + dy) * SPACE_COLS + col + dx);
    }
  }
};
/** ES-29: the sea of MAREA goes over everything, and no fire survives it. */
export const quenchFire = (space: LivingSpace): number => {
  let out = 0;
  for (let cell = 0; cell < SPACE_CELLS; cell += 1) if (GASES[space.kind[cell]] === "FIRE") {
    if (isActive(space, cell)) { space.count[space.kind[cell]] -= 1; space.count[NONE] += 1; }
    clear(space, cell);
    out += 1;
  }
  if (out > 0) space.version += 1;
  return out;
};
/** Every cell of the same gas that touches this one. */
const patchOf = (space: LivingSpace, start: number): number[] => {
  const kind = space.kind[start], seen = new Set([start]), patch = [start];
  for (let at = 0; at < patch.length && patch.length < PATCH_MAX; at += 1) {
    around(patch[at], (near) => {
      if (patch.length >= PATCH_MAX || seen.has(near) || space.kind[near] !== kind || !isActive(space, near)) return;
      seen.add(near);
      patch.push(near);
    });
  }
  return patch;
};

/** One gas on another: water puts out fire, fire melts frost and dries mist. */
const lay = (space: LivingSpace, cell: number, kind: number, amount: number) => {
  const here = space.kind[cell];
  if (here !== NONE && here !== kind && isActive(space, cell)) {
    if (here === FROST && kind === FIRE) { space.kind[cell] = MIST; space.leftMs[cell] = GAS_LIFE_MS; return; }
    // Frost keeps the water that falls on it, and nothing electric takes hold in it or in fire.
    if (here === FROST) { if (kind === MIST) space.leftMs[cell] = GAS_LIFE_MS; return; }
    if (here === FIRE && kind === CHARGE) return;
    space.soak[cell] -= amount * 1.2;
    if (space.soak[cell] < SOAK_ACTIVE) clear(space, cell);
    return;
  }
  if (here !== kind) { space.kind[cell] = kind; space.soak[cell] = 0; }
  space.soak[cell] = Math.min(SOAK_TOP, space.soak[cell] + amount);
  space.leftMs[cell] = GAS_LIFE_MS;
};

const set = (space: LivingSpace, id: SpaceMixId, x: number, y: number, start: number): SpaceMix | null => {
  const mix = MIX_BY_ID.get(id)!;
  if ((space.rest[id] ?? 0) > 0) return null;
  const cells = patchOf(space, start);
  space.rest[id] = mix.restMs;
  space.pending.push({ mix, x, y, cells, ageMs: 0 });
  if (id === "FREEZE") for (const cell of cells) { space.kind[cell] = FROST; space.leftMs[cell] = GAS_LIFE_MS; }
  else if (id === "WILDFIRE") {
    for (const cell of [...cells]) around(cell, (near) => {
      if (isActive(space, near)) return;
      space.kind[near] = FIRE;
      space.soak[near] = SOAK_ACTIVE + 0.1;
      space.leftMs[near] = GAS_LIFE_MS * 0.7;
      cells.push(near);
    });
  } else for (const cell of cells) clear(space, cell);
  space.version += 1;
  return mix;
};

/** A shot of the swarm lands here. Returns what it set off, if anything. */
export const touchSpace = (space: LivingSpace, energy: OrbiEnergyId | undefined, x: number, y: number, force = 1): SpaceMix | null => {
  const cell = cellAt(x, y);
  if (!energy || cell < 0) return null;
  const here = isActive(space, cell) ? space.kind[cell] : NONE;
  const kind = LEAVES[energy];
  if (here === MIST && kind === CHARGE || here === CHARGE && kind === MIST) return set(space, "DISCHARGE", x, y, cell);
  if (energy === "AERO") return here === MIST ? set(space, "FREEZE", x, y, cell) : here === FIRE ? set(space, "WILDFIRE", x, y, cell) : null;
  if (energy === "H2NOVA") return here === FIRE ? set(space, "BLAST", x, y, cell) : null;
  if (energy === "KINETRIX") return here === FROST ? set(space, "SHATTER", x, y, cell) : null;
  if (!kind) return null;
  lay(space, cell, kind, SOAK_HIT * force);
  const col = cell % SPACE_COLS;
  if (col > 0) lay(space, cell - 1, kind, SOAK_NEAR * force);
  if (col < SPACE_COLS - 1) lay(space, cell + 1, kind, SOAK_NEAR * force);
  if (cell >= SPACE_COLS) lay(space, cell - SPACE_COLS, kind, SOAK_NEAR * force);
  if (cell < SPACE_CELLS - SPACE_COLS) lay(space, cell + SPACE_COLS, kind, SOAK_NEAR * force);
  return null;
};

/** A whole area at once: an eruption, a meteorite, a burst of cargo. */
export const floodSpace = (space: LivingSpace, gas: Gas, x: number, y: number, radius: number): void => {
  const kind = GASES.indexOf(gas), reach = Math.ceil(radius / SPACE_CELL);
  for (let dy = -reach; dy <= reach; dy += 1) for (let dx = -reach; dx <= reach; dx += 1) {
    if (Math.hypot(dx, dy) * SPACE_CELL > radius) continue;
    const cell = cellAt(x + dx * SPACE_CELL, y + dy * SPACE_CELL);
    if (cell >= 0) lay(space, cell, kind, 0.8);
  }
};

export interface SpaceFoe { id: string; x: number; y: number; size: number; health: number; maxHealth: number; isBoss?: boolean; isDead?: boolean }
export interface SpaceStep<T extends SpaceFoe> {
  impacts: { foe: T; damage: number; gas: Gas | null }[];
  /** Inside frost, right now. */
  chilled: T[];
  /** What the pilot stands in. */
  pilot: Gas | null;
  events: SpaceEvent[];
}
/** Damage of each meeting: a floor that grows with the patch, and a share of the health. */
const STRIKE: Readonly<Partial<Record<SpaceMixId, [number, number, number]>>> = {
  DISCHARGE: [14, 0.9, 0.05], BLAST: [18, 1, 0.06], SHATTER: [16, 1, 0.055],
};
const BOSS_PART = 0.12;

/** Runs every frame and thinks ten times a second. */
export const stepLivingSpace = <T extends SpaceFoe>(
  space: LivingSpace, input: { deltaMs: number; pilot: { x: number; y: number }; foes: readonly T[] },
): SpaceStep<T> => {
  const { deltaMs, foes } = input;
  const step: SpaceStep<T> = { impacts: [], chilled: [], pilot: gasAt(space, input.pilot.x, input.pilot.y), events: space.pending };
  for (const id in space.rest) space.rest[id as SpaceMixId] = Math.max(0, space.rest[id as SpaceMixId]! - deltaMs);
  if (space.pending.length > 0) {
    for (const event of space.pending) {
      const strike = STRIKE[event.mix.id];
      if (!strike) continue;
      const inside = new Set(event.cells);
      for (const foe of foes) {
        if (foe.isDead) continue;
        const cell = cellAt(foe.x, foe.y);
        let hit = inside.has(cell);
        // Whoever stands at the edge is caught too, and a boss is wider than one cell.
        if (!hit && cell >= 0) around(cell, (near) => { hit ||= inside.has(near); });
        if (!hit) continue;
        const [floor, each, share] = strike;
        step.impacts.push({ foe, gas: null,
          damage: floor + Math.min(30, event.cells.length) * each + foe.maxHealth * share * (foe.isBoss ? BOSS_PART : 1) });
      }
    }
    space.recent.push(...space.pending);
    if (space.recent.length > 4) space.recent.splice(0, space.recent.length - 4);
    space.pending = [];
  }
  for (const event of space.recent) event.ageMs += deltaMs;
  if (space.recent.length > 0) space.recent = space.recent.filter(({ ageMs }) => ageMs < SPACE_EVENT_MS);

  if (space.count[FROST] > 0) {
    for (const foe of foes) {
      if (foe.isDead) continue;
      if (!foe.isBoss && gasAt(space, foe.x, foe.y) === "FROST") step.chilled.push(foe);
    }
  }
  space.clockMs += deltaMs;
  if (space.clockMs < SPACE_TICK_MS) return step;
  const passed = space.clockMs;
  space.clockMs = 0;
  space.tick += 1;
  space.version += 1;
  const count: LivingSpace["count"] = [0, 0, 0, 0, 0];
  for (let cell = 0; cell < SPACE_CELLS; cell += 1) {
    if (space.kind[cell] !== NONE) {
      space.leftMs[cell] -= passed;
      // What never became visible is forgotten sooner.
      if (space.soak[cell] < SOAK_ACTIVE) space.soak[cell] -= passed * 0.00016;
      if (space.leftMs[cell] <= 0 || space.soak[cell] <= 0) clear(space, cell);
    }
    count[isActive(space, cell) ? space.kind[cell] : NONE] += 1;
  }
  space.count = count;
  if (count[FIRE] > 0 && space.tick % BURN_EVERY === 0) {
    for (const foe of foes) {
      if (!foe.isDead && gasAt(space, foe.x, foe.y) === "FIRE") {
        step.impacts.push({ foe, gas: "FIRE", damage: 4 + foe.maxHealth * 0.012 * (foe.isBoss ? BOSS_PART : 1) });
      }
    }
  }
  return step;
};
export const SPACE_EVENT_MS = 620;

export interface SpaceShot { x: number; y: number; vx: number; vy: number; life: number; fromPlayer: boolean }
/** What a hit gains on a foe inside charged gas. */
export const CHARGED_HIT = 1.2;
/** Heat that mist and frost take from ENERGY each second, under the law of PYRA. */
export const COOLING = 16;
/** Share of its own way that a hostile shot loses inside the mist. */
export const MIST_DRAG = 0.5;
export const dragShots = (space: LivingSpace, shots: readonly SpaceShot[], deltaMs: number): void => {
  if (space.count[MIST] === 0) return;
  const back = MIST_DRAG * deltaMs / 16.6;
  for (const shot of shots) {
    if (shot.fromPlayer || shot.life <= 0 || gasAt(space, shot.x, shot.y) !== "MIST") continue;
    shot.x -= shot.vx * back;
    shot.y -= shot.vy * back;
  }
};
export const visibleCells = (space: LivingSpace): number => SPACE_CELLS - space.count[NONE];

const SEEN_KEY = "orbi_energy_swarm_living_space_v1";
export const knowsSpace = (): boolean => { try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return true; } };
export const learnSpace = (): void => { try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* it will be told again */ } };
