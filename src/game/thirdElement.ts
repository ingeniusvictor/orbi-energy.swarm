/**
 * ES-19B — EL TERCER ELEMENTO.
 *
 * A reaction between two energies leaves a small nebula behind. It lasts a few
 * seconds and longs for one more energy: when that ORBI, or one of its shots,
 * crosses it, the three together do something none of the pairs can do.
 *
 * Simulation only: no DOM and no Math.random. Damage always leaves as a ground
 * strike, an impact or an ordinary shot, so deaths, loot and boss rules stay in
 * the engine's single pipeline.
 */
import { displace } from "./crossfire";
import { ENERGY_REACTIONS, type EnergyReactionId } from "./energyReactions";
import type { AnatomyEnemy, AnatomyHostileShot } from "./swarmAnatomy";
import type { OrbiEnergyId } from "./types";
import type { GroundStrike } from "./worldLaws";

type Bilingual = Readonly<Record<"es" | "en", string>>;
export type ThirdElementId =
  | "STAR_STORM" | "DRIFTING_CLOUD" | "PLASMA_RAIL" | "GEYSER" | "SOLAR_WIND" | "HEAVY_WATER"
  | "HYDROGEN_FLARE" | "LIGHT_FAN" | "SINGULARITY" | "AURORA" | "METEOR_RAIN" | "SHOCK_FRONT" | "COLD_LASER";

export interface ThirdElement {
  id: ThirdElementId;
  /** The reaction that leaves the nebula and the energy that completes it. */
  from: EnergyReactionId;
  with: OrbiEnergyId;
  name: Bilingual;
  effect: Bilingual;
  color: string;
  lifeMs: number;
}

const chain = (
  id: ThirdElementId, from: EnergyReactionId, energy: OrbiEnergyId, color: string, lifeMs: number,
  es: string, en: string, effectEs: string, effectEn: string,
): ThirdElement => ({ id, from, with: energy, color, lifeMs, name: { es, en }, effect: { es: effectEs, en: effectEn } });

export const THIRD_ELEMENTS: readonly ThirdElement[] = [
  chain("STAR_STORM", "STEAM", "MAGNE", "#a5b4fc", 1_100, "Tormenta estelar", "Star storm",
    "Cinco rayos caen sobre los enemigos más cercanos", "Five bolts fall on the nearest foes"),
  chain("DRIFTING_CLOUD", "STEAM", "AERO", "#dbeafe", 5_200, "Nube viajera", "Drifting cloud",
    "La nube persigue enemigos y sigue esperando a MAGNE", "The cloud hunts foes and still awaits MAGNE"),
  chain("PLASMA_RAIL", "RAIL", "TERMO", "#fb923c", 700, "Riel de plasma", "Plasma rail",
    "Una línea de plasma atraviesa el campo entero", "A line of plasma cuts across the whole field"),
  chain("GEYSER", "FIRESTORM", "HYDRO", "#7dd3fc", 900, "Géiser estelar", "Star geyser",
    "Estalla hacia afuera y despeja todo a su alrededor", "Bursts outwards and clears everything around it"),
  chain("SOLAR_WIND", "FUEL_CELL", "AERO", "#bbf7d0", 900, "Viento solar", "Solar wind",
    "Borra los disparos enemigos y te devuelve escudo", "Erases enemy shots and gives shield back"),
  chain("HEAVY_WATER", "FISSION", "HYDRO", "#a3e635", 1_800, "Agua pesada", "Heavy water",
    "La fisión se sostiene: tres pulsos en vez de uno", "Fission holds on: three pulses instead of one"),
  chain("HYDROGEN_FLARE", "ELECTROLYSIS", "TERMO", "#fdba74", 700, "Llamarada de hidrógeno", "Hydrogen flare",
    "Todo el gas se enciende de una vez", "All the gas lights up at once"),
  chain("LIGHT_FAN", "PRISM", "KINETRIX", "#fde047", 500, "Abanico de luz", "Fan of light",
    "Diez rayos salen en todas direcciones", "Ten rays leave in every direction"),
  chain("SINGULARITY", "COLLAPSE", "QUANTUM", "#c084fc", 2_200, "Singularidad", "Singularity",
    "Nace un agujero negro que traga y después estalla", "A black hole is born: it swallows, then bursts"),
  chain("AURORA", "TEMPEST", "MAGNE", "#5eead4", 3_000, "Aurora", "Aurora",
    "Un velo de luz deja a todos casi inmóviles", "A veil of light leaves everyone almost still"),
  chain("METEOR_RAIN", "METEOR", "H2NOVA", "#fca5a5", 1_500, "Lluvia de meteoros", "Meteor rain",
    "Seis meteoros caen donde hay enemigos", "Six meteors fall where the foes are"),
  chain("SHOCK_FRONT", "SONIC", "ATON", "#f9a8d4", 900, "Frente de choque", "Shock front",
    "Una onda crece y golpea cada vez más lejos", "A wave grows and strikes further each time"),
  chain("COLD_LASER", "SUPERCONDUCTOR", "FOTON", "#a5f3fc", 1_600, "Láser frío", "Cold laser",
    "Un rayo congela y desgasta al enemigo más fuerte", "A beam freezes and wears down the strongest foe"),
];
export const THIRD_BY_ID: ReadonlyMap<ThirdElementId, ThirdElement> =
  new Map(THIRD_ELEMENTS.map((item) => [item.id, item]));

export const CLOUD_LIFE_MS = 3_600;
/** Long enough to see what was left before anything can complete it. */
export const CLOUD_BIRTH_MS = 320;
/** The pilot has the first chance to walk into it; a stray shot only counts later. */
export const CLOUD_SHOT_MS = 1_300;
export const CLOUD_REACH = 78;
export const MAX_CLOUDS = 2;
/** One chain in the whole field in this time, and each recipe rests longer. */
export const CHAIN_GAP_MS = 420;
export const CHAIN_REST_MS = 11_000;

export interface ReactionCloud {
  from: EnergyReactionId;
  x: number; y: number;
  ageMs: number; lifeMs: number;
  color: string;
  /** Energies on board that would complete it. */
  waits: OrbiEnergyId[];
}
export interface ActiveChain {
  id: ThirdElementId;
  x: number; y: number;
  ageMs: number; tickMs: number; beats: number;
  angle: number;
  /** Where it struck, for the drawing: lightning, meteors and the laser. */
  marks: { x: number; y: number; atMs: number }[];
}
export interface ThirdState {
  /** Chains completed in this run. */
  done: number;
  clouds: ReactionCloud[];
  chains: ActiveChain[];
  readyMs: number;
  rest: Partial<Record<ThirdElementId, number>>;
}
export const createThirdElement = (): ThirdState => ({ done: 0, clouds: [], chains: [], readyMs: 0, rest: {} });

const REACTION_BY_ID = new Map(ENERGY_REACTIONS.map((item) => [item.id, item] as const));
const recipesOf = (from: EnergyReactionId) => THIRD_ELEMENTS.filter((item) => item.from === from);

/** Called when a pair reacts. Leaves nothing if no ORBI on board could finish it. */
export const leaveCloud = (
  state: ThirdState, from: EnergyReactionId, x: number, y: number, owned: ReadonlySet<string>,
): boolean => {
  const waits = recipesOf(from)
    .filter((item) => owned.has(item.with) && !(state.rest[item.id]! > 0)).map((item) => item.with);
  if (waits.length === 0) return false;
  const known = state.clouds.findIndex((cloud) => cloud.from === from);
  if (known >= 0 && state.clouds[known].lifeMs - state.clouds[known].ageMs > 1_200) return false;
  if (known >= 0) state.clouds.splice(known, 1);
  if (state.clouds.length >= MAX_CLOUDS) return false;
  state.clouds.push({ from, x, y, ageMs: 0, lifeMs: CLOUD_LIFE_MS, waits, color: REACTION_BY_ID.get(from)!.color });
  return true;
};

export interface ThirdShot { x: number; y: number; vx: number; vy: number; damage: number }
export interface ThirdInput {
  deltaMs: number;
  nowMs: number;
  x: number; y: number;
  members: readonly { x: number; y: number; energyId?: OrbiEnergyId }[];
  enemies: readonly AnatomyEnemy[];
  shots: readonly (AnatomyHostileShot & { energyId?: OrbiEnergyId })[];
}
export interface ThirdStep {
  strikes: GroundStrike[];
  impacts: { enemy: AnatomyEnemy; damage: number }[];
  shots: ThirdShot[];
  heal: number;
  started: { chain: ThirdElement; x: number; y: number }[];
}

const strike = (
  x: number, y: number, radius: number, damage: number, healthShare: number,
): GroundStrike => ({ kind: "ANATOMY", x, y, halfWidth: radius, halfHeight: radius, damage, healthShare, playerDamage: 0 });
const alive = (enemies: readonly AnatomyEnemy[]) => enemies.filter((enemy) => !enemy.isDead && enemy.y > 0);
const gapTo = (body: { x: number; y: number }, x: number, y: number) => Math.hypot(body.x - x, body.y - y);
const nearest = (enemies: readonly AnatomyEnemy[], x: number, y: number, reach: number) =>
  alive(enemies).filter((enemy) => gapTo(enemy, x, y) < reach).sort((a, b) => gapTo(a, x, y) - gapTo(b, x, y));
/** Positive pushes away from the point, negative draws in. */
const shove = (enemies: readonly AnatomyEnemy[], x: number, y: number, reach: number, force: number, nowMs: number) => {
  for (const enemy of enemies) {
    const gap = gapTo(enemy, x, y);
    if (enemy.isDead || enemy.isBoss || gap > reach || gap < 4) continue;
    const step = force < 0 ? (gap < 16 ? 0 : force) : force * (1 - gap / reach * 0.6);
    enemy.x += (enemy.x - x) / gap * step;
    enemy.y += (enemy.y - y) / gap * step;
    displace(enemy, nowMs);
  }
};
const chill = (enemies: readonly AnatomyEnemy[], x: number, y: number, reach: number, ms: number) => {
  for (const enemy of enemies) {
    if (!enemy.isDead && gapTo(enemy, x, y) < reach) enemy.slowTimer = Math.max(enemy.slowTimer ?? 0, ms);
  }
};

type Runner = (chain: ActiveChain, input: ThirdInput, step: ThirdStep, first: boolean) => void;
/** True once each time a beat falls due. */
const beat = (item: ActiveChain, deltaMs: number, everyMs: number, limit: number): boolean => {
  item.tickMs -= deltaMs;
  if (item.tickMs > 0 || item.beats >= limit) return false;
  item.tickMs += everyMs;
  item.beats += 1;
  return true;
};
const mark = (item: ActiveChain, x: number, y: number) => { item.marks.push({ x, y, atMs: item.ageMs }); };

const RUN: Readonly<Record<ThirdElementId, Runner>> = {
  STAR_STORM: (item, { deltaMs, enemies }, step) => {
    if (!beat(item, deltaMs, 150, 5)) return;
    const prey = nearest(enemies, item.x, item.y, 330);
    const enemy = prey[(item.beats - 1) % Math.max(1, prey.length)];
    if (!enemy) return;
    mark(item, enemy.x, enemy.y);
    step.strikes.push(strike(enemy.x, enemy.y, 46, 9, 0.2));
  },
  DRIFTING_CLOUD: (item, { deltaMs, enemies }, step) => {
    const prey = nearest(enemies, item.x, item.y, 700)[0];
    if (prey) {
      const gap = gapTo(prey, item.x, item.y) || 1;
      const pace = Math.min(gap, 2.1 * deltaMs / 16.6);
      item.x += (prey.x - item.x) / gap * pace;
      item.y += (prey.y - item.y) / gap * pace;
    }
    if (!beat(item, deltaMs, 520, 9)) return;
    chill(enemies, item.x, item.y, 100, 900);
    step.strikes.push(strike(item.x, item.y, 92, 3, 0.05));
  },
  PLASMA_RAIL: (item, input, step, first) => {
    if (!first) return;
    item.angle = Math.atan2(item.y - input.y, item.x - input.x);
    const dx = Math.cos(item.angle), dy = Math.sin(item.angle);
    for (const enemy of alive(input.enemies)) {
      const along = (enemy.x - input.x) * dx + (enemy.y - input.y) * dy;
      const aside = Math.abs(-(enemy.x - input.x) * dy + (enemy.y - input.y) * dx);
      if (along < -20 || along > 900 || aside > 34 + enemy.size) continue;
      step.impacts.push({ enemy, damage: 14 + (enemy.isBoss ? 26 : enemy.maxHealth * 0.34) });
    }
    item.x = input.x;
    item.y = input.y;
  },
  GEYSER: (item, { nowMs, enemies }, step, first) => {
    if (!first) return;
    shove(enemies, item.x, item.y, 200, 88, nowMs);
    chill(enemies, item.x, item.y, 260, 1_500);
    step.strikes.push(strike(item.x, item.y, 150, 12, 0.22));
  },
  SOLAR_WIND: (item, { shots, x, y }, step, first) => {
    const front = Math.min(1, item.ageMs / 600) * 330;
    for (const shot of shots) {
      if (!shot.fromPlayer && shot.life > 0 && gapTo(shot, x, y) < front) shot.life = 0;
    }
    if (first) step.heal = 5;
    item.x = x;
    item.y = y;
  },
  HEAVY_WATER: (item, { deltaMs }, step) => {
    if (beat(item, deltaMs, 560, 3)) step.strikes.push(strike(item.x, item.y, 118, 9, 0.15));
  },
  HYDROGEN_FLARE: (item, _input, step, first) => {
    if (first) step.strikes.push(strike(item.x, item.y, 132, 20, 0.42));
  },
  LIGHT_FAN: (item, _input, step, first) => {
    if (!first) return;
    for (let ray = 0; ray < 10; ray += 1) {
      const angle = item.angle + ray / 10 * Math.PI * 2;
      step.shots.push({ x: item.x, y: item.y, vx: Math.cos(angle) * 10, vy: Math.sin(angle) * 10, damage: 15 });
    }
  },
  SINGULARITY: (item, { deltaMs, nowMs, enemies }, step) => {
    if (item.ageMs < 1_900) { shove(enemies, item.x, item.y, 215, -2.3 * deltaMs / 16.6, nowMs); return; }
    if (item.beats > 0) return;
    item.beats = 1;
    step.strikes.push(strike(item.x, item.y, 124, 15, 0.34));
  },
  AURORA: (item, { deltaMs, enemies }) => {
    if (beat(item, deltaMs, 300, 9)) chill(enemies, item.x, item.y, 300, 700);
  },
  METEOR_RAIN: (item, { deltaMs, enemies }, step) => {
    if (beat(item, deltaMs, 170, 6)) {
      const prey = nearest(enemies, item.x, item.y, 420);
      const turn = item.beats * 2.4 + item.angle;
      const enemy = prey[(item.beats * 3) % Math.max(1, prey.length)];
      mark(item, enemy ? enemy.x : item.x + Math.cos(turn) * 110, enemy ? enemy.y : item.y + Math.sin(turn) * 110);
    }
    // Each one is seen falling before it lands.
    for (const fall of item.marks) {
      if (fall.atMs < 0 || item.ageMs - fall.atMs < METEOR_FALL_MS) continue;
      fall.atMs = -item.ageMs;
      step.strikes.push(strike(fall.x, fall.y, 58, 11, 0.2));
    }
  },
  SHOCK_FRONT: (item, { deltaMs, nowMs, enemies }, step) => {
    if (!beat(item, deltaMs, 190, 4)) return;
    const reach = 60 + item.beats * 48;
    step.strikes.push(strike(item.x, item.y, reach, 5, 0.075));
    shove(enemies, item.x, item.y, reach, 13, nowMs);
  },
  COLD_LASER: (item, { deltaMs, enemies }, step) => {
    const strongest = alive(enemies).filter((enemy) => gapTo(enemy, item.x, item.y) < 460)
      .sort((a, b) => b.maxHealth - a.maxHealth)[0];
    item.marks = strongest ? [{ x: strongest.x, y: strongest.y, atMs: item.ageMs }] : [];
    if (!strongest || !beat(item, deltaMs, 200, 7)) return;
    strongest.slowTimer = Math.max(strongest.slowTimer ?? 0, 900);
    step.impacts.push({ enemy: strongest, damage: 5 + (strongest.isBoss ? 6 : strongest.maxHealth * 0.1) });
  },
};
export const METEOR_FALL_MS = 420;

/** Who completes this nebula right now: an ORBI inside it, or a shot crossing it. */
const completes = (cloud: ReactionCloud, input: ThirdInput): OrbiEnergyId | null => {
  if (cloud.ageMs < CLOUD_BIRTH_MS) return null;
  for (const { x, y, energyId } of input.members) {
    if (energyId && cloud.waits.includes(energyId) && gapTo({ x, y }, cloud.x, cloud.y) < CLOUD_REACH) return energyId;
  }
  if (cloud.ageMs < CLOUD_SHOT_MS) return null;
  for (const shot of input.shots) {
    if (shot.fromPlayer && shot.life > 0 && shot.energyId && cloud.waits.includes(shot.energyId) &&
      gapTo(shot, cloud.x, cloud.y) < CLOUD_REACH * 0.7) return shot.energyId;
  }
  return null;
};

export const stepThirdElement = (state: ThirdState, input: ThirdInput): ThirdStep => {
  const step: ThirdStep = { strikes: [], impacts: [], shots: [], heal: 0, started: [] };
  const { deltaMs } = input;
  if (deltaMs <= 0) return step;
  state.readyMs = Math.max(0, state.readyMs - deltaMs);
  for (const id of Object.keys(state.rest) as ThirdElementId[]) {
    state.rest[id]! -= deltaMs;
    if (state.rest[id]! <= 0) delete state.rest[id];
  }
  for (let index = state.clouds.length - 1; index >= 0; index -= 1) {
    const cloud = state.clouds[index];
    cloud.ageMs += deltaMs;
    // The cloud that AERO set in motion is carried by its own chain.
    const carrier = cloud.from === "STEAM" ? state.chains.find((item) => item.id === "DRIFTING_CLOUD") : null;
    if (carrier) { cloud.x = carrier.x; cloud.y = carrier.y; }
    if (cloud.ageMs >= cloud.lifeMs) { state.clouds.splice(index, 1); continue; }
    if (state.readyMs > 0) continue;
    const energy = completes(cloud, input);
    const recipe = energy && THIRD_ELEMENTS.find((item) => item.from === cloud.from && item.with === energy);
    if (!recipe) continue;
    state.done += 1;
    state.readyMs = CHAIN_GAP_MS;
    state.rest[recipe.id] = CHAIN_REST_MS;
    state.chains.push({
      id: recipe.id, x: cloud.x, y: cloud.y, ageMs: -deltaMs, tickMs: 0, beats: 0, angle: cloud.x * 0.13, marks: [],
    });
    step.started.push({ chain: recipe, x: cloud.x, y: cloud.y });
    const still = cloud.waits.filter((item) => item !== energy);
    if (recipe.id === "DRIFTING_CLOUD" && still.length > 0) {
      cloud.waits = still;
      cloud.lifeMs = cloud.ageMs + recipe.lifeMs;
    } else {
      state.clouds.splice(index, 1);
      if (recipe.id === "STAR_STORM") state.chains = state.chains.filter((item) => item.id !== "DRIFTING_CLOUD");
    }
  }
  for (let index = state.chains.length - 1; index >= 0; index -= 1) {
    const item = state.chains[index];
    const first = item.ageMs < 0;
    item.ageMs += deltaMs;
    RUN[item.id](item, input, step, first);
    if (item.ageMs >= THIRD_BY_ID.get(item.id)!.lifeMs) state.chains.splice(index, 1);
  }
  return step;
};
