/**
 * ES-14D — every world obeys its own law, for ENERGY and its enemies alike.
 *
 *  GRAVITY  (ASTERIA) gravity wells swing bodies around and accelerate the
 *           shots that cross them; ENERGY glides instead of stopping dead.
 *  CONVEYOR (FERRUM)  belts drag everything and presses crush what they carry.
 *  HEAT     (PYRA)    standing still builds heat: more damage, faster Dash,
 *           and a burn if it is never released. The Dash releases it as a ring.
 *
 * Pure simulation: no DOM, no Math.random, no damage of its own. It reports
 * where ground hits land and the engine resolves them in its usual pipeline.
 */
import { standing, WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import {
  ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID, type PlayableWorld,
} from "./ferrumWorld";
import {
  CALDERA_REACH, createLawTaming, projectTamedDrift, stepLawTaming, type LawTaming,
} from "./lawTaming";

export type WorldLawId = "NONE" | "GRAVITY" | "CONVEYOR" | "HEAT";

export interface GravityWell { x: number; y: number; radius: number; spin: 1 | -1 }
export interface ConveyorBelt { y: number; half: number; direction: 1 | -1 }
export type PressPhase = "IDLE" | "WARN" | "SLAM";
export interface IndustrialPress {
  x: number; y: number; phase: PressPhase; remainingMs: number;
}
export type VentPhase = "WARN" | "ERUPT";
export interface LavaVent {
  x: number; y: number; phase: VentPhase; remainingMs: number;
  /** Erupts under an enemy for the pilot, and never hurts ENERGY. */
  tamed?: boolean;
}

export interface GroundStrike {
  kind: "PRESS" | "VENT" | "HEAT_RING" | "GAIA_BLOOM" | "MISSION_PULSE" | "WELL_BURST" | "ANATOMY" | "SPLASH" | "SPORE";
  x: number; y: number; halfWidth: number; halfHeight: number;
  /** Damage to one enemy: a floor plus a share of its maximum health. */
  damage: number; healthShare: number;
  /** Damage to ENERGY when it stands inside; zero means it is safe. */
  playerDamage: number;
}

export type WorldLawSignal =
  | "BELT_WARNING" | "BELT_REVERSED" | "PRESS_WARNING" | "PRESS_SLAM"
  | "VENT_WARNING" | "VENT_ERUPT" | "HOT" | "OVERHEAT_BURN" | "HEAT_RELEASED"
  | "TAMED" | "TAME_ENDED";

export interface WorldLawState {
  readonly law: WorldLawId;
  readonly sector: number;
  seed: number;
  glideX: number;
  glideY: number;
  wells: GravityWell[];
  belts: ConveyorBelt[];
  beltClockMs: number;
  beltTravel: number;
  presses: IndustrialPress[];
  vents: LavaVent[];
  ventTimerMs: number;
  heat: number;
  hot: boolean;
  burnTimerMs: number;
  /** ES-16A: the law can work for the pilot for a few seconds. */
  taming: LawTaming;
}

export const WELL_RADIUS = 165;
export const WELL_CORE_RADIUS = 30;
export const SLINGSHOT_DAMAGE = 1.35;
export const SLINGSHOT_SPEED = 1.25;
export const BELT_SPEED = 1.7;
export const BELT_HALF = 48;
export const BELT_PERIOD_MS = 9_500;
export const BELT_WARNING_MS = 1_500;
export const PRESS_HALF_WIDTH = 72;
export const PRESS_HALF_HEIGHT = 52;
export const PRESS_WARNING_MS = 1_300;
export const PRESS_SLAM_MS = 420;
export const PRESS_IDLE_MS = 4_600;
export const VENT_RADIUS = 58;
export const VENT_WARNING_MS = 1_350;
export const VENT_ERUPT_MS = 520;
export const VENT_INTERVAL_MS = 3_900;
export const HEAT_MAX = 100;
export const HEAT_HOT = 55;
export const HEAT_RELEASE_MIN = 25;
export const HEAT_BURN_INTERVAL_MS = 1_100;
export const HEAT_BURN_DAMAGE = 5;

export const projectWorldLaw = (
  worldRunActive: boolean, world: PlayableWorld,
): WorldLawId => {
  if (!worldRunActive) return "NONE";
  if (world === ASTERIA_WORLD_CHOICE) return "GRAVITY";
  if (world === FERRUM_WORLD_ID) return "CONVEYOR";
  return world === PYRA_WORLD_ID ? "HEAT" : "NONE";
};

/** Small deterministic generator, so a sector is the same for every replay. */
const next = (state: { seed: number }): number => {
  state.seed = (state.seed + 0x6d2b79f5) >>> 0;
  let t = state.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
};

/** Never on the arena centre, where every run starts. */
const WELL_ANCHORS = [
  [330, 270], [1270, 270], [330, 700], [1270, 700], [800, 170], [800, 800],
] as const;

export const createWorldLaw = (law: WorldLawId, sector: number): WorldLawState => {
  const state: WorldLawState = {
    law, sector, seed: Math.imul(sector + 1, 2_654_435_761) >>> 0,
    glideX: 0, glideY: 0, wells: [], belts: [], beltClockMs: 0, beltTravel: 0,
    presses: [], vents: [], ventTimerMs: VENT_INTERVAL_MS, heat: 0, hot: false,
    burnTimerMs: 0, taming: createLawTaming(law, sector),
  };
  if (law === "GRAVITY") {
    const anchors = WELL_ANCHORS.map((anchor) => ({ anchor, order: next(state) }))
      .sort((a, b) => a.order - b.order);
    const count = sector <= 1 ? 1 : sector <= 4 ? 2 : 3;
    for (let index = 0; index < count; index += 1) {
      const [x, y] = standing(anchors[index].anchor[0], anchors[index].anchor[1]);
      state.wells.push({
        x: x + (next(state) - 0.5) * 90, y: y + (next(state) - 0.5) * 60,
        radius: WELL_RADIUS, spin: index % 2 === 0 ? 1 : -1,
      });
    }
  }
  if (law === "CONVEYOR") {
    state.belts.push({ y: WORLD_HEIGHT * 0.3, half: BELT_HALF, direction: 1 });
    if (sector >= 2) {
      state.belts.push({ y: WORLD_HEIGHT * 0.72, half: BELT_HALF, direction: -1 });
      state.belts.forEach((belt, index) => state.presses.push({
        x: WORLD_WIDTH * (0.3 + 0.4 * next(state)), y: belt.y,
        phase: "IDLE", remainingMs: PRESS_IDLE_MS * (0.7 + index * 0.55),
      }));
    }
  }
  return state;
};

export interface LawDrift { x: number; y: number }
const STILL: LawDrift = Object.freeze({ x: 0, y: 0 });

/**
 * Where the law carries a body standing at one point, per 60 Hz frame. Heavy
 * bodies ask for a fraction of it; anchored bosses never ask.
 */
export const projectLawDrift = (
  state: WorldLawState, x: number, y: number, isPlayer: boolean,
): LawDrift => {
  const tamed = projectTamedDrift(state, x, y, isPlayer);
  if (tamed) return tamed;
  if (state.law === "GRAVITY") {
    for (const well of state.wells) {
      const dx = well.x - x;
      const dy = well.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance >= well.radius || distance < 1) continue;
      const grip = 1 - distance / well.radius;
      const nx = dx / distance;
      const ny = dy / distance;
      // Bodies settle on a ring around the core instead of piling up on it.
      const ring = isPlayer ? 92 : 78;
      const inward = Math.max(-1.6, Math.min(1, (distance - ring) / 60)) *
        (isPlayer ? 0.42 : 1.15) * (0.35 + grip);
      const swing = (isPlayer ? 1.35 : 1.7) * (0.4 + grip) * well.spin;
      return { x: nx * inward - ny * swing, y: ny * inward + nx * swing };
    }
    return STILL;
  }
  if (state.law === "CONVEYOR") {
    for (const belt of state.belts) {
      const offset = Math.abs(y - belt.y);
      if (offset >= belt.half) continue;
      const grip = Math.min(1, (belt.half - offset) / 14);
      return { x: BELT_SPEED * belt.direction * grip * projectBeltPower(state), y: 0 };
    }
  }
  return STILL;
};

/** A wild well holds a body this long; then it breaks loose and comes for you.
 * Otherwise a sector could wait forever for enemies orbiting in a corner. */
export const WELL_HOLD_MS = 5_000;
export const WELL_FREE_MS = 4_000;
export interface WellGrip { heldMs: number; freeMs: number }

export const stepWellGrip = (grip: WellGrip, inside: boolean, deltaMs: number): boolean => {
  if (grip.freeMs > 0) {
    grip.freeMs = Math.max(0, grip.freeMs - deltaMs);
    return false;
  }
  if (!inside) {
    grip.heldMs = Math.max(0, grip.heldMs - deltaMs);
    return true;
  }
  grip.heldMs += deltaMs;
  if (grip.heldMs < WELL_HOLD_MS) return true;
  grip.heldMs = 0;
  grip.freeMs = WELL_FREE_MS;
  return false;
};

/** Belts brake during the warning and speed back up after turning. */
export const projectBeltPower = (state: WorldLawState): number => {
  const untilTurn = BELT_PERIOD_MS - state.beltClockMs;
  if (untilTurn < BELT_WARNING_MS) return Math.max(0, untilTurn / BELT_WARNING_MS);
  return Math.min(1, state.beltClockMs / 500);
};

/** The well a shot is crossing, if any. */
export const findSlingshotWell = (
  state: WorldLawState, x: number, y: number,
): GravityWell | null => {
  if (state.law !== "GRAVITY") return null;
  for (const well of state.wells) {
    const dx = well.x - x;
    const dy = well.y - y;
    if (dx * dx + dy * dy < well.radius * well.radius * 0.72) return well;
  }
  return null;
};

/** Heat is worth holding: up to +35% damage right before it burns. */
export const projectHeatDamage = (state: WorldLawState): number =>
  state.law === "HEAT" && state.heat >= HEAT_HOT
    ? 1.12 + 0.23 * ((state.heat - HEAT_HOT) / (HEAT_MAX - HEAT_HOT))
    : 1;

/** Extra Dash recovery per simulated millisecond. */
export const projectHeatDashRecovery = (state: WorldLawState): number =>
  state.law === "HEAT" ? (state.heat / HEAT_MAX) * 5 : 0;

export interface WorldLawStep {
  strikes: GroundStrike[];
  signals: WorldLawSignal[];
  /** Extra displacement for ENERGY this step. */
  shift: LawDrift;
}

export interface WorldLawInput {
  deltaMs: number;
  playerX: number;
  playerY: number;
  /** What the pilot's own controls moved ENERGY this step. */
  inputX: number;
  inputY: number;
  dashing: boolean;
  /** Presses and vents rest while a boss is on stage. */
  bossActive: boolean;
  /** The swarm carries an energy that understands this law. */
  attuned?: boolean;
  /** Living enemies: only read while a tamed caldera chooses where to erupt. */
  prey?: readonly LawDrift[];
}

export const stepWorldLaw = (state: WorldLawState, input: WorldLawInput): WorldLawStep => {
  const strikes: GroundStrike[] = [];
  const signals: WorldLawSignal[] = [];
  const { deltaMs } = input;
  if (state.law === "NONE" || deltaMs <= 0) return { strikes, signals, shift: STILL };
  const frames = deltaMs / 16.6;
  stepLawTaming(state, input, strikes, signals);
  const tamed = state.taming.active !== null;
  const drift = projectLawDrift(state, input.playerX, input.playerY, true);
  let shiftX = input.dashing ? 0 : drift.x * frames;
  let shiftY = input.dashing ? 0 : drift.y * frames;

  if (state.law === "GRAVITY") {
    const velocityX = input.inputX / frames;
    const velocityY = input.inputY / frames;
    const grip = 1 - Math.pow(0.9, frames);
    state.glideX += (velocityX - state.glideX) * grip;
    state.glideY += (velocityY - state.glideY) * grip;
    // A Dash leaves momentum behind, but never a second Dash.
    const speed = Math.hypot(state.glideX, state.glideY);
    if (speed > 5) { state.glideX *= 5 / speed; state.glideY *= 5 / speed; }
    if (!input.dashing) {
      shiftX += (state.glideX - velocityX) * 0.55 * frames;
      shiftY += (state.glideY - velocityY) * 0.55 * frames;
    }
  }

  // A tamed belt stops its own clock, so the law resumes exactly where it was.
  if (state.law === "CONVEYOR" && tamed) state.beltTravel += BELT_SPEED * 2.2 * frames;
  else if (state.law === "CONVEYOR") {
    const before = state.beltClockMs;
    state.beltClockMs += deltaMs;
    const warnAt = BELT_PERIOD_MS - BELT_WARNING_MS;
    if (before < warnAt && state.beltClockMs >= warnAt) signals.push("BELT_WARNING");
    if (state.beltClockMs >= BELT_PERIOD_MS) {
      state.beltClockMs -= BELT_PERIOD_MS;
      for (const belt of state.belts) belt.direction = belt.direction === 1 ? -1 : 1;
      signals.push("BELT_REVERSED");
    }
    state.beltTravel += BELT_SPEED * projectBeltPower(state) * frames;
    for (const press of state.presses) {
      if (input.bossActive && press.phase === "IDLE") continue;
      press.remainingMs -= deltaMs;
      if (press.remainingMs > 0) continue;
      if (press.phase === "IDLE") {
        press.phase = "WARN";
        press.remainingMs = PRESS_WARNING_MS;
        signals.push("PRESS_WARNING");
      } else if (press.phase === "WARN") {
        press.phase = "SLAM";
        press.remainingMs = PRESS_SLAM_MS;
        signals.push("PRESS_SLAM");
        strikes.push({
          kind: "PRESS", x: press.x, y: press.y,
          halfWidth: PRESS_HALF_WIDTH, halfHeight: PRESS_HALF_HEIGHT,
          damage: 38, healthShare: 0.55, playerDamage: 14,
        });
      } else {
        press.phase = "IDLE";
        press.remainingMs = PRESS_IDLE_MS;
        press.x = WORLD_WIDTH * (0.22 + 0.56 * next(state));
      }
    }
  }

  if (state.law === "HEAT") {
    const speed = Math.hypot(input.inputX, input.inputY) / frames;
    const before = state.heat;
    // Beside the caldera the heat has somewhere to go.
    const { caldera } = state.taming;
    const pouring = caldera !== null && !tamed && state.taming.restMs <= 0 &&
      Math.hypot(caldera.x - input.playerX, caldera.y - input.playerY) < CALDERA_REACH;
    const rate = pouring ? -34 : speed < 0.9 ? 21 : speed < 1.9 ? 4 : -9;
    state.heat = Math.max(0, Math.min(HEAT_MAX, state.heat + rate * (deltaMs / 1000)));
    if (input.dashing && state.heat >= HEAT_RELEASE_MIN) {
      const reach = 78 + state.heat * 1.05;
      strikes.push({
        kind: "HEAT_RING", x: input.playerX, y: input.playerY,
        halfWidth: reach, halfHeight: reach,
        damage: 12 + state.heat * 0.5, healthShare: 0.12 + state.heat * 0.0028,
        playerDamage: 0,
      });
      state.heat = 0;
      state.burnTimerMs = 0;
      signals.push("HEAT_RELEASED");
    }
    if (before < HEAT_HOT && state.heat >= HEAT_HOT && !state.hot) {
      state.hot = true;
      signals.push("HOT");
    }
    if (state.heat < HEAT_HOT - 15) state.hot = false;
    if (state.heat >= HEAT_MAX && !tamed) {
      state.burnTimerMs += deltaMs;
      if (state.burnTimerMs >= HEAT_BURN_INTERVAL_MS) {
        state.burnTimerMs -= HEAT_BURN_INTERVAL_MS;
        signals.push("OVERHEAT_BURN");
      }
    } else {
      state.burnTimerMs = HEAT_BURN_INTERVAL_MS * 0.35;
    }
    stepVents(state, input, strikes, signals);
  }
  return { strikes, signals, shift: { x: shiftX, y: shiftY } };
};

const stepVents = (
  state: WorldLawState, input: WorldLawInput,
  strikes: GroundStrike[], signals: WorldLawSignal[],
): void => {
  for (let index = state.vents.length - 1; index >= 0; index -= 1) {
    const ventNow = state.vents[index];
    ventNow.remainingMs -= input.deltaMs;
    if (ventNow.remainingMs > 0) continue;
    if (ventNow.phase === "WARN") {
      ventNow.phase = "ERUPT";
      ventNow.remainingMs = VENT_ERUPT_MS;
      signals.push("VENT_ERUPT");
      strikes.push({
        kind: "VENT", x: ventNow.x, y: ventNow.y,
        halfWidth: VENT_RADIUS, halfHeight: VENT_RADIUS,
        damage: 30, healthShare: 0.4, playerDamage: ventNow.tamed ? 0 : 11,
      });
      if (!ventNow.tamed && Math.hypot(ventNow.x - input.playerX, ventNow.y - input.playerY) < VENT_RADIUS * 2.2) {
        state.heat = Math.min(HEAT_MAX, state.heat + 22);
      }
    } else {
      state.vents.splice(index, 1);
    }
  }
  if (state.sector < 2 || input.bossActive || state.taming.active) return;
  state.ventTimerMs -= input.deltaMs;
  if (state.ventTimerMs > 0) return;
  state.ventTimerMs = VENT_INTERVAL_MS * (0.8 + next(state) * 0.4);
  const angle = next(state) * Math.PI * 2;
  const reach = 40 + next(state) * 190;
  state.vents.push({
    x: Math.max(80, Math.min(WORLD_WIDTH - 80, input.playerX + Math.cos(angle) * reach)),
    y: Math.max(80, Math.min(WORLD_HEIGHT - 80, input.playerY + Math.sin(angle) * reach)),
    phase: "WARN", remainingMs: VENT_WARNING_MS,
  });
  signals.push("VENT_WARNING");
};

export const isInsideStrike = (
  strike: GroundStrike, x: number, y: number, radius: number,
): boolean => {
  const dx = Math.abs(x - strike.x);
  const dy = Math.abs(y - strike.y);
  if (strike.kind === "PRESS") {
    return dx < strike.halfWidth + radius * 0.5 && dy < strike.halfHeight + radius * 0.5;
  }
  return Math.hypot(dx, dy) < strike.halfWidth + radius * 0.6;
};

type Bilingual = Readonly<Record<"es" | "en", string>>;
export const WORLD_LAW_TEXT: Readonly<Record<Exclude<WorldLawId, "NONE">, {
  name: Bilingual; rule: Bilingual;
  /** How to put the law on the pilot's side: written beside the object itself. */
  tame: Bilingual;
  tamed: Bilingual;
}>> = {
  GRAVITY: {
    name: { es: "Ley de gravedad", en: "Law of gravity" },
    rule: {
      es: "Los agujeros negros te hacen orbitar. Tus disparos que los cruzan pegan 35% más.",
      en: "Black holes swing you into orbit. Your shots that cross them hit 35% harder.",
    },
    tame: { es: "Orbita el agujero negro para domarlo", en: "Orbit the black hole to tame it" },
    tamed: { es: "El agujero negro caza para ti", en: "The black hole hunts for you" },
  },
  CONVEYOR: {
    name: { es: "Ley de la corriente", en: "Law of the current" },
    rule: {
      es: "El plasma arrastra a todos. Lleva a los enemigos bajo los meteoritos.",
      en: "Plasma drags everyone. Lead your enemies under the meteors.",
    },
    tame: { es: "Viaja en la corriente para domarla", en: "Ride the current to tame it" },
    tamed: { es: "La corriente sigue tu paso", en: "The current follows you" },
  },
  HEAT: {
    name: { es: "Ley del calor", en: "Law of heat" },
    rule: {
      es: "Quieto acumulas calor: más daño, pero te quemas. El Dash lo suelta como un anillo.",
      en: "Standing still builds heat: more damage, then burns. Dash releases it as a ring.",
    },
    tame: { es: "Dale tu calor al corazón de magma", en: "Pour your heat into the magma heart" },
    tamed: { es: "La lava apunta por ti", en: "The lava aims for you" },
  },
};
