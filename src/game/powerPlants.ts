/**
 * ES-18A — CENTRALES.
 *
 * Twelve trios of energies are the twelve real ways of making power. When the
 * Heart, the Halo and the Trail hold one of those trios, in any order, the
 * swarm becomes that plant and one rule of the game changes. Every energy
 * belongs to exactly four plants.
 *
 * Simulation only: no DOM and no Math.random. Damage always leaves as a ground
 * strike, an impact or an ordinary shot, so deaths, loot and boss rules stay in
 * the engine's single pipeline.
 */
import { displace } from "./crossfire";
import {
  ANATOMY_PLACES, REWIRE_MS, type AnatomyEnergy, type AnatomyEnemy, type AnatomyHostileShot,
  type AnatomyPlace, type AnatomyState,
} from "./swarmAnatomy";
import type { GroundStrike } from "./worldLaws";

type Bilingual = Readonly<Record<"es" | "en", string>>;
export type PlantId =
  | "GREEN_HYDROGEN" | "NUCLEAR" | "COMBINED" | "FUSION" | "OFFSHORE" | "SOLAR_DISH"
  | "TIDAL" | "GEOTHERMAL" | "SOLAR_SAIL" | "FLYWHEEL" | "ENTANGLED" | "STAR_CELL";

export interface PowerPlant {
  id: PlantId;
  trio: readonly [AnatomyEnergy, AnatomyEnergy, AnatomyEnergy];
  name: Bilingual;
  rule: Bilingual;
  color: string;
}

const plant = (
  id: PlantId, trio: PowerPlant["trio"], color: string,
  es: string, en: string, ruleEs: string, ruleEn: string,
): PowerPlant => ({ id, trio, color, name: { es, en }, rule: { es: ruleEs, en: ruleEn } });

export const POWER_PLANTS: readonly PowerPlant[] = [
  plant("GREEN_HYDROGEN", ["FOTON", "HYDRO", "H2NOVA"], "#67e8f9", "Hidrógeno verde", "Green hydrogen",
    "El escudo que te sobra se guarda y vuelve cuando estás en peligro",
    "Spare shield is stored and comes back when you are in danger"),
  plant("NUCLEAR", ["ATON", "HYDRO", "TERMO"], "#a3e635", "Reactor nuclear", "Nuclear reactor",
    "Cada impacto calienta el reactor: suéltalo con el Dash antes de que te queme",
    "Every hit heats the reactor: vent it with the Dash before it burns you"),
  plant("COMBINED", ["AERO", "TERMO", "H2NOVA"], "#fdba74", "Ciclo combinado", "Combined cycle",
    "Cada cinco caídos lanzas una galaxia que arrastra a los enemigos",
    "Every five foes that fall you launch a galaxy that drags enemies along"),
  plant("FUSION", ["ATON", "MAGNE", "H2NOVA"], "#f0abfc", "Anillo de fusión", "Fusion ring",
    "Los disparos enemigos quedan atrapados en tu órbita y el Dash los devuelve",
    "Enemy shots are caught in your orbit and the Dash throws them back"),
  plant("OFFSHORE", ["AERO", "HYDRO", "MAGNE"], "#7dd3fc", "Viento estelar", "Stellar wind",
    "Los enemigos cercanos son arrastrados hacia donde te mueves",
    "Nearby enemies are swept the way you move"),
  plant("SOLAR_DISH", ["FOTON", "TERMO", "KINETRIX"], "#fde047", "Espejo solar", "Solar mirror",
    "Si te quedas quieto, el sol se concentra en el enemigo más fuerte",
    "While you stand still, the sun focuses on the strongest enemy"),
  plant("TIDAL", ["HYDRO", "MAGNE", "KINETRIX"], "#38bdf8", "Marea gravitatoria", "Gravity tide",
    "La marea atrae a los enemigos cinco segundos y después los lanza lejos",
    "The tide draws enemies in for five seconds, then hurls them away"),
  plant("GEOTHERMAL", ["TERMO", "ATON", "KINETRIX"], "#fb7185", "Corazón de magma", "Magma heart",
    "Cada cuatro caídos, una erupción estalla bajo los tres enemigos más fuertes",
    "Every four foes that fall, an eruption bursts under the three strongest"),
  plant("SOLAR_SAIL", ["FOTON", "AERO", "QUANTUM"], "#fef08a", "Vela solar", "Solar sail",
    "Cada disparo que te roza te acelera; al cuarto, un destello borra los demás",
    "Every shot that grazes you speeds you up; the fourth sets off a flash that erases the rest"),
  plant("FLYWHEEL", ["AERO", "KINETRIX", "QUANTUM"], "#c4b5fd", "Volante de inercia", "Flywheel",
    "Moverte acumula giro; al frenar o hacer Dash sale como una onda",
    "Moving stores spin; braking or dashing lets it out as a wave"),
  plant("ENTANGLED", ["ATON", "MAGNE", "QUANTUM"], "#e879f9", "Red entrelazada", "Entangled grid",
    "Dos enemigos quedan unidos: lo que hiere a uno hiere al otro",
    "Two enemies are bound: what hurts one hurts the other"),
  plant("STAR_CELL", ["FOTON", "QUANTUM", "H2NOVA"], "#fef9c3", "Pila estelar", "Star cell",
    "Cada siete segundos nace una estrella que recibe un golpe por ti",
    "Every seven seconds a star is born that takes one blow for you"),
];

export const PLANT_BY_ID: ReadonlyMap<PlantId, PowerPlant> = new Map(POWER_PLANTS.map((item) => [item.id, item]));

export const findPlant = (energies: readonly (AnatomyEnergy | null | undefined)[]): PowerPlant | null => {
  if (energies.length < 3 || energies.some((energy) => !energy)) return null;
  return POWER_PLANTS.find(({ trio }) => trio.every((energy) => energies.includes(energy))) ?? null;
};

/** The plant the swarm is right now: all three places wired and present. */
export const litPlant = (anatomy: AnatomyState): PowerPlant | null =>
  anatomy.rewireMs > 0 || ANATOMY_PLACES.some((place) => anatomy.levels[place] <= 0)
    ? null : findPlant(ANATOMY_PLACES.map((place) => anatomy.places[place]));

/** Plants that could be lit with the energies on board. */
export const buildablePlants = (owned: ReadonlySet<string>): PowerPlant[] =>
  POWER_PLANTS.filter(({ trio }) => trio.every((energy) => owned.has(energy)));

/** Seats a whole trio at once; energies already at work keep their place. */
export const wirePlant = (anatomy: AnatomyState, id: PlantId): boolean => {
  const target = PLANT_BY_ID.get(id);
  if (!target || findPlant(ANATOMY_PLACES.map((place) => anatomy.places[place]))?.id === id) return false;
  const waiting = target.trio.filter((energy) => !ANATOMY_PLACES.some((place) => anatomy.places[place] === energy));
  const next = {} as Record<AnatomyPlace, AnatomyEnergy | null>;
  for (const place of ANATOMY_PLACES) {
    const current = anatomy.places[place];
    next[place] = current && target.trio.includes(current) ? current : waiting.shift() ?? null;
  }
  anatomy.places = next;
  anatomy.rewireMs = REWIRE_MS;
  anatomy.nodes = [];
  anatomy.past = [];
  anatomy.reserve = 0;
  anatomy.guardMs = 0;
  return true;
};

export const TANK_MAX = 40;
export const HEAT_PER_HIT = 2.1;
export const CRITICAL_MS = 4_000;
export const GALAXY_KILLS = 5;
export const GALAXY_LIFE_MS = 3_600;
export const GALAXY_REACH = 128;
export const RING_REACH = 96;
export const RING_MAX = 6;
export const RING_REST_MS = 2_200;
export const WIND_REACH = 250;
export const MIRROR_CHARGE_MS = 1_000;
export const MIRROR_REACH = 430;
export const EBB_MS = 5_000;
export const TIDE_REACH = 270;
export const MAGMA_KILLS = 4;
export const MAGMA_DELAY_MS = 800;
export const GRAZE_REACH = 64;
export const SAIL_GRAZES = 4;
export const SAIL_MS = 2_000;
export const SPIN_MS = 2_400;
export const TWIN_REACH = 460;
export const TWIN_SHARE = 0.45;
export const STAR_MS = 7_000;
export const STAR_MAX = 3;
export const STAR_ORBIT = 60;

export interface PlantBody { x: number; y: number; vx: number; vy: number; ageMs: number; lifeMs: number; tickMs: number }
export interface PlantState {
  id: PlantId | null;
  litMs: number;
  /** Times the rule has acted since the plant was lit. */
  acts: number;
  /** Tank, heat, spin or pips, from 0 to 1: what the gauge shows. */
  charge: number;
  clockMs: number;
  kills: number;
  /** Shots caught, grazes counted or stars alive. */
  count: number;
  criticalMs: number;
  stillMs: number;
  boostMs: number;
  dashing: boolean;
  bodies: PlantBody[];
  target: { x: number; y: number } | null;
  twins: [AnatomyEnemy, AnatomyEnemy] | null;
  grazed: WeakSet<object>;
}

export const createPlant = (): PlantState => ({
  id: null, litMs: 0, acts: 0, charge: 0, clockMs: 0, kills: 0, count: 0, criticalMs: 0, stillMs: 0,
  boostMs: 0, dashing: false, bodies: [], target: null, twins: null, grazed: new WeakSet(),
});

export interface PlantShot { x: number; y: number; vx: number; vy: number; damage: number }
export interface PlantStep {
  strikes: GroundStrike[];
  impacts: { enemy: AnatomyEnemy; damage: number }[];
  shots: PlantShot[];
  heal: number;
  /** The reactor leaked: ENERGY takes this blow. */
  leak: number;
  boosted: boolean;
  flashes: { x: number; y: number; radius: number }[];
  /** The plant has just been switched on. */
  lit: PowerPlant | null;
}
export interface PlantInput {
  deltaMs: number;
  nowMs: number;
  x: number; y: number;
  movedX: number; movedY: number;
  dashing: boolean;
  shield: number; shieldMax: number;
  enemies: readonly AnatomyEnemy[];
  shots: readonly AnatomyHostileShot[];
  items: readonly { x: number; y: number; consumed?: boolean }[];
}

const strike = (
  x: number, y: number, radius: number, damage: number, healthShare: number,
): GroundStrike => ({ kind: "ANATOMY", x, y, halfWidth: radius, halfHeight: radius, damage, healthShare, playerDamage: 0 });

const alive = (enemies: readonly AnatomyEnemy[]) => enemies.filter((enemy) => !enemy.isDead && enemy.y > 0);
const gapTo = (enemy: AnatomyEnemy, x: number, y: number) => Math.hypot(enemy.x - x, enemy.y - y);
const closest = (enemies: readonly AnatomyEnemy[], x: number, y: number, reach: number) => {
  let best: AnatomyEnemy | null = null;
  let gap = reach;
  for (const enemy of enemies) {
    const distance = enemy.isDead ? Infinity : gapTo(enemy, x, y);
    if (distance < gap) { gap = distance; best = enemy; }
  }
  return best;
};
const shove = (enemy: AnatomyEnemy, dx: number, dy: number, nowMs: number, mark: boolean) => {
  if (enemy.isBoss) return;
  enemy.x += dx;
  enemy.y += dy;
  if (mark) displace(enemy, nowMs);
};

type Runner = (state: PlantState, input: PlantInput, step: PlantStep, power: number, dashStarted: boolean) => void;
const RUN: Readonly<Record<PlantId, Runner>> = {
  GREEN_HYDROGEN: (state, { shield, shieldMax, x, y }, step, power) => {
    const tank = state.charge * TANK_MAX;
    if (tank < 10 || shield <= 0 || shield > shieldMax * 0.4) return;
    step.heal = Math.min(tank, shieldMax - shield);
    step.strikes.push(strike(x, y, 150, tank * 0.6 * power, 0.012 * tank));
    state.charge = 0;
  },
  NUCLEAR: (state, { deltaMs, x, y, shield, shieldMax }, step, power, dashStarted) => {
    if (state.criticalMs <= 0) {
      if (state.charge < 1) { state.charge = Math.max(0, state.charge - deltaMs * 0.00003); return; }
      state.criticalMs = CRITICAL_MS;
    }
    state.criticalMs -= deltaMs;
    if (dashStarted) step.strikes.push(strike(x, y, 235, 34 * power, 0.5));
    else if (state.criticalMs <= 0) {
      // It stings, but never finishes off who has not learnt the rule yet.
      if (shield > shieldMax * 0.35) step.leak = 7;
      step.strikes.push(strike(x, y, 130, 14 * power, 0.2));
    } else return;
    state.charge = 0;
    state.criticalMs = 0;
  },
  COMBINED: (state, { deltaMs, nowMs, x, y, enemies }, step, power) => {
    state.charge = state.kills / GALAXY_KILLS;
    if (state.kills >= GALAXY_KILLS && state.bodies.length < 3) {
      const prey = closest(enemies, x, y, 900);
      const gap = prey ? gapTo(prey, x, y) || 1 : 1;
      state.kills -= GALAXY_KILLS;
      state.bodies.push({ x, y, ageMs: 0, lifeMs: GALAXY_LIFE_MS, tickMs: 0,
        vx: prey ? (prey.x - x) / gap * 2.5 : 2.5, vy: prey ? (prey.y - y) / gap * 2.5 : 0 });
    }
    const frames = deltaMs / 16.6;
    for (const body of state.bodies) {
      body.x += body.vx * frames;
      body.y += body.vy * frames;
      body.tickMs -= deltaMs;
      for (const enemy of enemies) {
        const gap = gapTo(enemy, body.x, body.y);
        if (enemy.isDead || gap > GALAXY_REACH + enemy.size || gap < 6) continue;
        const inX = (body.x - enemy.x) / gap, inY = (body.y - enemy.y) / gap;
        shove(enemy, (inX * 1.7 - inY * 2.2 + body.vx * 0.5) * frames, (inY * 1.7 + inX * 2.2 + body.vy * 0.5) * frames, nowMs, true);
      }
      if (body.tickMs > 0) continue;
      body.tickMs = 450;
      step.strikes.push(strike(body.x, body.y, 84, 5 * power, 0.085));
    }
  },
  FUSION: (state, { deltaMs, x, y, enemies, shots }, step, power, dashStarted) => {
    state.clockMs = Math.max(0, state.clockMs - deltaMs);
    if (state.clockMs <= 0) {
      for (const shot of shots) {
        if (state.count >= RING_MAX) break;
        if (shot.fromPlayer || shot.life <= 0 || Math.hypot(shot.x - x, shot.y - y) > RING_REACH) continue;
        shot.life = 0;
        state.count += 1;
        step.flashes.push({ x: shot.x, y: shot.y, radius: 26 });
      }
    }
    state.charge = state.count / RING_MAX;
    if (state.count === 0 || !(dashStarted || state.count >= RING_MAX)) return;
    const prey = alive(enemies).sort((a, b) => gapTo(a, x, y) - gapTo(b, x, y)).slice(0, RING_MAX);
    if (prey.length === 0) return;
    for (let index = 0; index < state.count; index += 1) {
      const angle = index / state.count * Math.PI * 2;
      const from = { x: x + Math.cos(angle) * RING_REACH * 0.7, y: y + Math.sin(angle) * RING_REACH * 0.7 };
      const enemy = prey[index % prey.length];
      const gap = gapTo(enemy, from.x, from.y) || 1;
      step.shots.push({ ...from, vx: (enemy.x - from.x) / gap * 9.5, vy: (enemy.y - from.y) / gap * 9.5,
        damage: (12 + (enemy.isBoss ? 10 : enemy.maxHealth * 0.22)) * power });
    }
    state.count = 0;
    state.clockMs = RING_REST_MS;
  },
  OFFSHORE: (state, { deltaMs, nowMs, x, y, movedX, movedY, enemies }) => {
    const moved = Math.hypot(movedX, movedY);
    state.charge = Math.min(1, moved / (deltaMs / 16.6) / 5);
    state.target = moved > 0.2 ? { x: movedX / moved, y: movedY / moved } : null;
    if (moved < 0.6 * deltaMs / 16.6) return;
    for (const enemy of enemies) {
      if (enemy.isDead || gapTo(enemy, x, y) > WIND_REACH) continue;
      shove(enemy, movedX * 0.62, movedY * 0.62, nowMs, true);
    }
  },
  SOLAR_DISH: (state, { deltaMs, x, y, movedX, movedY, enemies }, step, power) => {
    const still = Math.hypot(movedX, movedY) / (deltaMs / 16.6) < 0.7;
    state.stillMs = still ? state.stillMs + deltaMs : Math.max(0, state.stillMs - deltaMs * 3);
    state.stillMs = Math.min(MIRROR_CHARGE_MS, state.stillMs);
    state.charge = state.stillMs / MIRROR_CHARGE_MS;
    state.target = null;
    if (state.stillMs < MIRROR_CHARGE_MS) return;
    let prey: AnatomyEnemy | null = null;
    for (const enemy of enemies) {
      if (enemy.isDead || gapTo(enemy, x, y) > MIRROR_REACH) continue;
      if (!prey || enemy.maxHealth > prey.maxHealth) prey = enemy;
    }
    if (!prey) return;
    state.target = { x: prey.x, y: prey.y };
    prey.burnMs = Math.max(prey.burnMs ?? 0, 600);
    state.clockMs -= deltaMs;
    if (state.clockMs > 0) return;
    state.clockMs = 240;
    step.impacts.push({ enemy: prey, damage: (5 + (prey.isBoss ? 6 : prey.maxHealth * 0.075)) * power });
  },
  TIDAL: (state, { deltaMs, nowMs, x, y, enemies, items }, step, power) => {
    state.clockMs += deltaMs;
    state.charge = Math.min(1, state.clockMs / EBB_MS);
    const frames = deltaMs / 16.6;
    if (state.clockMs < EBB_MS) {
      for (const enemy of enemies) {
        const gap = gapTo(enemy, x, y);
        if (enemy.isDead || gap > TIDE_REACH || gap < 74) continue;
        shove(enemy, (x - enemy.x) / gap * 0.75 * frames, (y - enemy.y) / gap * 0.75 * frames, nowMs, false);
      }
      for (const item of items as { x: number; y: number; consumed?: boolean }[]) {
        const gap = Math.hypot(item.x - x, item.y - y);
        if (item.consumed || gap > TIDE_REACH || gap < 2) continue;
        item.x += (x - item.x) / gap * Math.min(gap, 3.4 * frames);
        item.y += (y - item.y) / gap * Math.min(gap, 3.4 * frames);
      }
      return;
    }
    state.clockMs = 0;
    step.strikes.push(strike(x, y, 215, 13 * power, 0.24));
    for (const enemy of enemies) {
      const gap = gapTo(enemy, x, y) || 1;
      if (!enemy.isDead && gap < 235) shove(enemy, (enemy.x - x) / gap * 95, (enemy.y - y) / gap * 95, nowMs, true);
    }
  },
  GEOTHERMAL: (state, { deltaMs, enemies }, step, power) => {
    state.charge = state.kills / MAGMA_KILLS;
    if (state.kills >= MAGMA_KILLS) {
      const strongest = alive(enemies).sort((a, b) => b.maxHealth - a.maxHealth).slice(0, 3);
      if (strongest.length > 0) {
        state.kills -= MAGMA_KILLS;
        for (const { x, y } of strongest) {
          state.bodies.push({ x, y, vx: 0, vy: 0, ageMs: 0, lifeMs: MAGMA_DELAY_MS + 420, tickMs: MAGMA_DELAY_MS });
        }
      }
    }
    for (const body of state.bodies) {
      if (body.tickMs <= 0) continue;
      body.tickMs -= deltaMs;
      if (body.tickMs <= 0) step.strikes.push(strike(body.x, body.y, 84, 16 * power, 0.32));
    }
  },
  SOLAR_SAIL: (state, { deltaMs, x, y, shots, enemies, dashing }, step, power) => {
    for (const shot of shots) {
      if (shot.fromPlayer || shot.life <= 0 || state.grazed.has(shot)) continue;
      if (Math.hypot(shot.x - x, shot.y - y) > GRAZE_REACH) continue;
      state.grazed.add(shot);
      state.count += 1;
      state.boostMs = SAIL_MS;
    }
    // Crossing an enemy with the Dash fills the sail too.
    if (dashing) {
      for (const enemy of enemies) {
        if (enemy.isDead || state.grazed.has(enemy) || gapTo(enemy, x, y) > GRAZE_REACH) continue;
        state.grazed.add(enemy);
        state.count += 1;
        state.boostMs = SAIL_MS;
      }
    }
    state.boostMs = Math.max(0, state.boostMs - deltaMs);
    step.boosted = state.boostMs > 0;
    if (state.count >= SAIL_GRAZES) {
      state.count = 0;
      for (const shot of shots) {
        if (!shot.fromPlayer && Math.hypot(shot.x - x, shot.y - y) < 270) shot.life = 0;
      }
      step.strikes.push(strike(x, y, 200, 16 * power, 0.3));
      step.flashes.push({ x, y, radius: 270 });
    }
    state.charge = state.count / SAIL_GRAZES;
  },
  FLYWHEEL: (state, { deltaMs, nowMs, x, y, movedX, movedY, enemies }, step, power, dashStarted) => {
    const speed = Math.hypot(movedX, movedY) / (deltaMs / 16.6);
    if (speed > 1.2 && !dashStarted) {
      state.charge = Math.min(1, state.charge + deltaMs / SPIN_MS);
      state.stillMs = 0;
      return;
    }
    state.stillMs += deltaMs;
    if (state.charge < 0.3 || (!dashStarted && state.stillMs < 90)) return;
    const spin = state.charge;
    state.charge = 0;
    step.strikes.push(strike(x, y, 90 + 125 * spin, (7 + 13 * spin) * power, 0.1 + 0.2 * spin));
    for (const enemy of enemies) {
      const gap = gapTo(enemy, x, y) || 1;
      if (!enemy.isDead && gap < 100 + 125 * spin) {
        shove(enemy, (enemy.x - x) / gap * 48 * spin, (enemy.y - y) / gap * 48 * spin, nowMs, true);
      }
    }
  },
  ENTANGLED: (state, { deltaMs, x, y, enemies }) => {
    state.clockMs -= deltaMs;
    const broken = !state.twins || state.twins.some((enemy) => enemy.isDead) ||
      gapTo(state.twins[0], state.twins[1].x, state.twins[1].y) > TWIN_REACH * 1.4;
    if (broken) state.twins = null;
    state.charge = state.twins ? 1 : 0;
    if (!broken || state.clockMs > 0) return;
    state.clockMs = 350;
    const near = alive(enemies).filter((enemy) => gapTo(enemy, x, y) < 620)
      .sort((a, b) => b.maxHealth - a.maxHealth);
    const partner = near.find((enemy, index) => index > 0 && gapTo(enemy, near[0].x, near[0].y) < TWIN_REACH);
    if (partner) state.twins = [near[0], partner];
  },
  STAR_CELL: (state, { deltaMs }) => {
    if (state.count < STAR_MAX) state.clockMs += deltaMs;
    if (state.clockMs >= STAR_MS) { state.clockMs = 0; state.count += 1; }
    state.charge = state.count >= STAR_MAX ? 1 : state.clockMs / STAR_MS;
  },
};

/** Runs the plant the swarm is now; changing the trio starts it from cold. */
export const stepPlant = (state: PlantState, anatomy: AnatomyState, input: PlantInput): PlantStep => {
  const step: PlantStep = {
    strikes: [], impacts: [], shots: [], heal: 0, leak: 0, boosted: false, flashes: [], lit: null,
  };
  if (input.deltaMs <= 0) return step;
  const now = litPlant(anatomy);
  if ((now?.id ?? null) !== state.id) {
    Object.assign(state, createPlant(), { id: now?.id ?? null });
    step.lit = now;
  }
  const dashStarted = input.dashing && !state.dashing;
  state.dashing = input.dashing;
  if (!now) return step;
  state.litMs += input.deltaMs;
  for (let index = state.bodies.length - 1; index >= 0; index -= 1) {
    const body = state.bodies[index];
    body.ageMs += input.deltaMs;
    if (body.ageMs >= body.lifeMs) state.bodies.splice(index, 1);
  }
  const levels = ANATOMY_PLACES.reduce((sum, place) => sum + anatomy.levels[place], 0) / 3;
  RUN[now.id](state, input, step, 1 + (levels - 1) * 0.1, dashStarted);
  if (step.strikes.length + step.impacts.length + step.shots.length > 0 || step.heal > 0) state.acts += 1;
  return step;
};

/** An ordinary hit of the swarm landed. Returns what its twin must feel. */
export const plantOnHit = (
  state: PlantState, enemy: AnatomyEnemy, damage: number,
): { enemy: AnatomyEnemy; damage: number } | null => {
  if (state.id === "NUCLEAR" && state.criticalMs <= 0) {
    state.charge = Math.min(1, state.charge + HEAT_PER_HIT / 100);
  }
  if (state.id !== "ENTANGLED" || !state.twins) return null;
  const [one, two] = state.twins;
  const other = enemy === one ? two : enemy === two ? one : null;
  if (!other || other.isDead) return null;
  state.acts += 1;
  return { enemy: other, damage: damage * TWIN_SHARE };
};

export const plantOnKill = (state: PlantState): void => {
  if (state.id === "COMBINED" || state.id === "GEOTHERMAL") state.kills = Math.min(state.kills + 1, 12);
};

/** Shield that did not fit. */
export const plantOnSpareShield = (state: PlantState, amount: number): void => {
  if (state.id === "GREEN_HYDROGEN") state.charge = Math.min(1, state.charge + Math.max(0, amount) / TANK_MAX);
};

/** A blow is about to reach ENERGY; a star may take it whole. */
export const plantOnBlow = (state: PlantState, x: number, y: number): GroundStrike | null => {
  if (state.id !== "STAR_CELL" || state.count <= 0) return null;
  state.count -= 1;
  state.acts += 1;
  return strike(x, y, 140, 16, 0.28);
};
