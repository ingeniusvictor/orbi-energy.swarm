/**
 * ES-23B — CADENA ALIMENTARIA.
 *
 * Whatever lives in a world eats from it. In ASTERIA it drinks from flowers of
 * light, in FERRUM from knots of plasma, in PYRA from mother embers. In some
 * sectors three of them come to feed, tied to the food by a thread. Whoever eats
 * in peace takes it to the next wave. Cut the threads, by taking down the guest
 * or by crossing the thread with the Dash, and the next wave arrives hungry.
 *
 * Simulation only: no DOM and no Math.random. The engine creates the guests and
 * resolves their deaths; here they are only moved while they eat.
 */
import { standing } from "./constants";
import { EnemyType, type Enemy } from "./types";
import type { WorldLawId } from "./worldLaws";

type Bilingual = Readonly<Record<"es" | "en", string>>;
export type FoodLaw = Exclude<WorldLawId, "NONE">;
export interface Food {
  /** Cell of public/assets/forged/food.webp. */
  cell: number;
  name: Bilingual;
  /** "Tres comen… de la flor de luz". */
  from: Bilingual;
  guest: EnemyType;
  color: string;
}
export const FOODS: Readonly<Record<FoodLaw, Food>> = {
  GRAVITY: { cell: 0, name: { es: "Flor de luz", en: "Flower of light" }, from: { es: "de la flor de luz", en: "from the flower of light" },
    guest: EnemyType.ION_SAIL, color: "#a9c4ff" },
  CONVEYOR: { cell: 1, name: { es: "Nudo de plasma", en: "Plasma knot" }, from: { es: "del nudo de plasma", en: "from the plasma knot" },
    guest: EnemyType.SHADE_GEAR, color: "#67d8ff" },
  HEAT: { cell: 2, name: { es: "Brasa madre", en: "Mother ember" }, from: { es: "de la brasa madre", en: "from the mother ember" },
    guest: EnemyType.CINDERLING, color: "#ff9d4d" },
};

/** Strength the next wave loses for each number of threads cut. */
export const HUNGER = [0, 0.2, 0.28, 0.35] as const;
export const GUESTS = 3;
export const FOOD_OPENS_MS = 6_500;
/** What a guest needs to eat its fill. */
export const FEAST_MS = 13_000;
export const FOOD_REACH = 104;
export const GUEST_HEALTH = 2;
const ARRIVE_MS = 2_400, LEAVE_MS = 1_300, CLOSE_MS = 1_600, SNAP_MS = 420;

/** Quiet sectors in the middle of a world: there is always a next wave to weaken. */
export const servesFood = (law: WorldLawId, sector: number): law is FoodLaw =>
  law !== "NONE" && sector >= 3 && sector <= 7 && sector % 2 === 1;

export type GuestState = "ARRIVING" | "EATING" | "LEAVING" | "GONE";
export interface Guest {
  enemyId: string;
  angle: number;
  state: GuestState;
  ageMs: number;
  /** From 0 to 1. */
  fed: number;
  from: { x: number; y: number };
  x: number; y: number;
}
export interface FoodState {
  law: FoodLaw | null;
  sector: number;
  phase: "WAIT" | "OPEN" | "CLOSING" | "OVER";
  clockMs: number;
  x: number; y: number;
  guests: Guest[];
  cut: number;
  /** Threads that have just snapped, for the drawing. */
  snaps: { x: number; y: number; ageMs: number }[];
  /** How the wave of one sector arrives. */
  hungry: { sector: number; share: number } | null;
}
export const createFoodChain = (): FoodState => ({
  law: null, sector: 0, phase: "OVER", clockMs: 0, x: 0, y: 0, guests: [], cut: 0, snaps: [], hungry: null,
});

const PLACES = [[340, 280], [1_260, 280], [340, 690], [1_260, 690], [800, 200], [800, 770]] as const;
/** Far enough to be a decision, near enough to arrive in time, and away from whatever the law put there. */
export const placeFood = (
  pilot: { x: number; y: number }, avoid: readonly { x: number; y: number }[], sector: number,
): { x: number; y: number } => {
  const score = ([x, y]: readonly [number, number], index: number) => {
    const gap = Math.hypot(x - pilot.x, y - pilot.y);
    const crowd = Math.min(400, ...avoid.map((thing) => Math.hypot(thing.x - x, thing.y - y)));
    return Math.abs(gap - 500) + Math.max(0, 230 - crowd) * 3 + ((index * 7 + sector * 3) % 6) * 12;
  };
  const [x, y] = PLACES.map(([px, py]) => standing(px, py)).map((place, index) => ({ place, value: score(place, index) })).sort((a, b) => a.value - b.value)[0].place;
  return { x, y };
};

export const openFoodChain = (state: FoodState, law: WorldLawId, sector: number): void => {
  const serves = servesFood(law, sector);
  Object.assign(state, { law: serves ? law : null, sector, phase: serves ? "WAIT" : "OVER", clockMs: 0, guests: [], cut: 0, snaps: [] });
};
export const isFeasting = (state: FoodState): boolean => state.phase === "OPEN";

export type FoodEvent =
  | { type: "OPEN" }
  | { type: "CUT"; by: "DASH" | "DEFEAT"; x: number; y: number; enemy: Enemy | null }
  | { type: "FED"; x: number; y: number; enemy: Enemy }
  | { type: "CLOSED"; cut: number };
export interface FoodInput {
  deltaMs: number;
  /** Where ENERGY is, and how much it moved in this frame. */
  pilot: { x: number; y: number; movedX: number; movedY: number; dashing: boolean };
  enemies: readonly Enemy[];
  avoid: readonly { x: number; y: number }[];
}

const crosses = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): boolean => {
  const side = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  return side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0;
};
const ease = (t: number) => 1 - (1 - Math.min(1, t)) ** 3;

/** The engine asks for guests with `OPEN`, creates them and hands them over here. */
export const seatGuest = (state: FoodState, enemy: Enemy, index: number): void => {
  const angle = index * Math.PI * 2 / GUESTS + state.sector;
  const from = { x: state.x + Math.cos(angle) * 620, y: state.y + Math.sin(angle) * 620 };
  // Whoever has food is sturdier: a stray shot does not send it away from the table.
  Object.assign(enemy, { feeding: true, x: from.x, y: from.y, health: enemy.health * GUEST_HEALTH, maxHealth: enemy.maxHealth * GUEST_HEALTH });
  state.guests.push({ enemyId: enemy.id, angle, state: "ARRIVING", ageMs: -index * 350, fed: 0, from, x: from.x, y: from.y });
};

const snap = (state: FoodState, guest: Guest, by: "DASH" | "DEFEAT", enemy: Enemy | null, events: FoodEvent[]) => {
  state.cut += 1;
  state.snaps.push({ x: guest.x, y: guest.y, ageMs: 0 });
  guest.state = "GONE";
  events.push({ type: "CUT", by, x: guest.x, y: guest.y, enemy });
};

export const stepFoodChain = (state: FoodState, input: FoodInput): FoodEvent[] => {
  const events: FoodEvent[] = [], { deltaMs, pilot, enemies } = input;
  state.snaps = state.snaps.filter((item) => (item.ageMs += deltaMs) < SNAP_MS);
  if (state.phase === "OVER" || deltaMs <= 0) return events;
  state.clockMs += deltaMs;
  if (state.phase === "WAIT") {
    if (state.clockMs < FOOD_OPENS_MS) return events;
    Object.assign(state, placeFood(pilot, input.avoid, state.sector), { phase: "OPEN", clockMs: 0 });
    return [{ type: "OPEN" }];
  }
  if (state.phase === "CLOSING") {
    if (state.clockMs >= CLOSE_MS) state.phase = "OVER";
    return events;
  }
  const px = pilot.x - pilot.movedX, py = pilot.y - pilot.movedY;
  for (const guest of state.guests) {
    if (guest.state === "GONE") continue;
    const enemy = enemies.find(({ id }) => id === guest.enemyId);
    guest.ageMs += deltaMs;
    if (!enemy || enemy.isDead) {
      if (guest.state === "LEAVING") guest.state = "GONE";
      else snap(state, guest, "DEFEAT", null, events);
      continue;
    }
    guest.angle += deltaMs * 0.00022;
    const sway = FOOD_REACH + Math.sin(state.clockMs * 0.0021 + guest.angle * 3) * 7;
    const seat = { x: state.x + Math.cos(guest.angle) * sway, y: state.y + Math.sin(guest.angle) * sway };
    if (guest.state === "ARRIVING") {
      const way = ease(Math.max(0, guest.ageMs) / ARRIVE_MS);
      guest.x = guest.from.x + (seat.x - guest.from.x) * way;
      guest.y = guest.from.y + (seat.y - guest.from.y) * way;
      if (guest.ageMs >= ARRIVE_MS) { guest.state = "EATING"; guest.ageMs = 0; }
    } else if (guest.state === "EATING") {
      guest.x = seat.x;
      guest.y = seat.y;
      guest.fed = Math.min(1, guest.fed + deltaMs / FEAST_MS);
      if (pilot.dashing && crosses(px, py, pilot.x, pilot.y, state.x, state.y, guest.x, guest.y)) {
        enemy.feeding = false;
        snap(state, guest, "DASH", enemy, events);
        continue;
      }
      if (guest.fed >= 1) { guest.state = "LEAVING"; guest.ageMs = 0; guest.from = { x: guest.x, y: guest.y }; }
    } else {
      const way = (guest.ageMs / LEAVE_MS) ** 2 * 760;
      guest.x = guest.from.x + Math.cos(guest.angle) * way;
      guest.y = guest.from.y + Math.sin(guest.angle) * way;
      if (guest.ageMs >= LEAVE_MS) {
        guest.state = "GONE";
        events.push({ type: "FED", x: guest.x, y: guest.y, enemy });
      }
    }
    enemy.x = guest.x;
    enemy.y = guest.y;
    enemy.vx = 0;
    enemy.vy = 0;
  }
  if (state.guests.length > 0 && state.guests.every((guest) => guest.state === "GONE")) events.push(closeFood(state));
  return events;
};
/** The last guest is gone, or the sector ended before they finished. */
const closeFood = (state: FoodState): FoodEvent => {
  state.phase = "CLOSING";
  state.clockMs = 0;
  if (state.cut > 0) state.hungry = { sector: state.sector + 1, share: HUNGER[Math.min(GUESTS, state.cut)] };
  return { type: "CLOSED", cut: state.cut };
};
export const endFeast = (state: FoodState): FoodEvent | null => {
  if (state.phase !== "OPEN") { if (state.phase === "WAIT") state.phase = "OVER"; return null; }
  state.guests = [];
  return closeFood(state);
};

/** How much weaker the wave of this sector arrives. */
export const hungerOf = (state: FoodState, sector: number): number => state.hungry?.sector === sector ? state.hungry.share : 0;
export const HUNGRY_SIZE = 0.93;
/** Weighs each enemy once, the first time it is seen. Returns how many arrived hungry. */
export const weighEnemies = (state: FoodState, sector: number, enemies: readonly Enemy[]): number => {
  const share = hungerOf(state, sector);
  let thin = 0;
  for (const enemy of enemies) {
    if (enemy.weighed) continue;
    enemy.weighed = true;
    if (share === 0 || enemy.isBoss || enemy.isMinion || enemy.feeding || enemy.milestoneKind) continue;
    enemy.health *= 1 - share;
    enemy.maxHealth *= 1 - share;
    enemy.size *= HUNGRY_SIZE;
    enemy.hungry = true;
    thin += 1;
  }
  return thin;
};

const SEEN_KEY = "orbi_energy_swarm_food_chain_v1";
export const knowsFood = (): boolean => { try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return true; } };
export const learnFood = (): void => { try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* it will be told again */ } };
