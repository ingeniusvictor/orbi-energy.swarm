/**
 * ES-16C — CORAZÓN, HALO AND ESTELA.
 *
 * Three places in the swarm, nine energies: the same energy does three
 * different jobs depending on where it sits. The Heart decides what every hit
 * of the swarm does, the Halo how ENERGY is protected, and the Trail what its
 * movement leaves behind. Twenty-seven behaviours, none of them a plain bonus.
 *
 * Simulation only: no DOM and no Math.random. It may slow, push or ignite the
 * bodies it receives, but damage always leaves as an impact or a ground strike
 * for the engine to resolve, so deaths, loot and boss rules stay in one place.
 */
import { displace } from "./crossfire";
import type { OrbiEnergyId } from "./types";
import type { GroundStrike } from "./worldLaws";

export type AnatomyPlace = "CORE" | "HALO" | "TRAIL";
export const ANATOMY_PLACES: readonly AnatomyPlace[] = ["CORE", "HALO", "TRAIL"];
export type AnatomyEnergy =
  "FOTON" | "HYDRO" | "AERO" | "TERMO" | "MAGNE" | "ATON" | "KINETRIX" | "QUANTUM" | "H2NOVA";
export const ANATOMY_ENERGIES: readonly AnatomyEnergy[] =
  ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "QUANTUM", "H2NOVA"];
type Bilingual = Readonly<Record<"es" | "en", string>>;

export const PLACE_TEXT: Readonly<Record<AnatomyPlace, { name: Bilingual; what: Bilingual }>> = {
  CORE: { name: { es: "Corazón", en: "Heart" },
    what: { es: "Lo que hace cada impacto del enjambre", en: "What every hit of the swarm does" } },
  HALO: { name: { es: "Halo", en: "Halo" },
    what: { es: "Cómo te protege", en: "How it protects you" } },
  TRAIL: { name: { es: "Estela", en: "Trail" },
    what: { es: "Lo que deja tu movimiento", en: "What your movement leaves behind" } },
};

export const ANATOMY_TEXT: Readonly<Record<AnatomyPlace, Readonly<Record<AnatomyEnergy, Bilingual>>>> = {
  CORE: {
    FOTON: { es: "Los disparos atraviesan a un enemigo más", en: "Shots go through one more enemy" },
    HYDRO: { es: "Los disparos frenan y uno de cada tres salta a otro enemigo", en: "Shots slow, and one in three leaps to another enemy" },
    AERO: { es: "Cada impacto empuja y deja descolocado al enemigo", en: "Every hit shoves the enemy out of place" },
    TERMO: { es: "Los impactos encienden al enemigo", en: "Hits set the enemy on fire" },
    MAGNE: { es: "Cada impacto junta a los enemigos cercanos", en: "Every hit gathers the enemies around" },
    ATON: { es: "Quien cae estalla y daña a los suyos", en: "Whoever falls bursts and hurts its own" },
    KINETRIX: { es: "En movimiento, los disparos vuelan más rápido y perforan", en: "While you move, shots fly faster and pierce" },
    QUANTUM: { es: "Cada quinto disparo golpea también por la espalda", en: "Every fifth shot also strikes from behind" },
    H2NOVA: { es: "Cada doce impactos te devuelven escudo", en: "Every twelve hits give you shield back" },
  },
  HALO: {
    FOTON: { es: "Deslumbra: los enemigos cercanos no pueden disparar", en: "Dazzles: nearby enemies cannot shoot" },
    HYDRO: { es: "Una gota se traga un proyectil cada tres segundos", en: "A drop swallows one shot every three seconds" },
    AERO: { es: "Un remolino desvía los proyectiles que se acercan", en: "A whirl bends the shots that come close" },
    TERMO: { es: "Quien se acerca demasiado se quema", en: "Whoever comes too close burns" },
    MAGNE: { es: "Atrapa un proyectil y lo devuelve al más cercano", en: "Catches a shot and returns it to the nearest foe" },
    ATON: { es: "Al recibir un golpe, suelta una explosión alrededor", en: "When hit, it bursts all around" },
    KINETRIX: { es: "Cada golpe recibido recarga tu Dash", en: "Every blow you take recharges your Dash" },
    QUANTUM: { es: "Uno de cada cuatro golpes te atraviesa sin dañarte", en: "One blow in four passes right through you" },
    H2NOVA: { es: "Una reserva absorbe daño y se rellena si no te golpean", en: "A reserve absorbs damage and refills while you avoid blows" },
  },
  TRAIL: {
    FOTON: { es: "Tu camino de luz te trae los objetos cercanos", en: "Your path of light brings nearby items to you" },
    HYDRO: { es: "Un río que frena al enemigo y te acelera si lo recorres", en: "A river that slows foes and speeds you up along it" },
    AERO: { es: "Una corriente que aparta a quien la cruza", en: "A current that throws aside whoever crosses it" },
    TERMO: { es: "Dejas fuego a tu paso", en: "You leave fire behind" },
    MAGNE: { es: "Un riel que atrapa a quien lo pisa", en: "A rail that holds whoever steps on it" },
    ATON: { es: "Dejas minas que estallan al tocarlas", en: "You leave mines that burst when touched" },
    KINETRIX: { es: "Moverte recarga el Dash, y el Dash golpea a su paso", en: "Moving recharges the Dash, and the Dash strikes along the way" },
    QUANTUM: { es: "Tu yo de hace un instante también dispara", en: "The you of a moment ago also shoots" },
    H2NOVA: { es: "Dejas burbujas: vuelve por ellas y recuperas escudo", en: "You leave bubbles: come back for them to regain shield" },
  },
};

/** Which three hearts each place shows in the world and in the menus. */
export const isAnatomyEnergy = (id: OrbiEnergyId | undefined): id is AnatomyEnergy =>
  id !== undefined && (ANATOMY_ENERGIES as readonly string[]).includes(id);

/** Changing the swarm takes a breath: for this long no place works. */
export const REWIRE_MS = 2_500;
export const TRAIL_STEP = 34;
export const TRAIL_LIFE_MS = 2_600;
export const TRAIL_LIMIT = 24;
export const TRAIL_REACH = 24;
export const MINE_STEP = 230;
export const MINE_LIMIT = 4;
export const MINE_LIFE_MS = 14_000;
export const MINE_ARM_MS = 600;
export const BUBBLE_STEP = 260;
export const BUBBLE_LIFE_MS = 9_000;
export const BUBBLE_ARM_MS = 1_300;
export const BUBBLE_HEAL = 3;
export const BURN_MS = 2_600;
export const BURN_TICK_MS = 500;
export const DAZZLE_REACH = 128;
export const DROP_REACH = 66;
export const DROP_MS = 3_000;
export const WHIRL_REACH = 122;
export const CORONA_REACH = 62;
export const MAGNET_REACH = 84;
export const MAGNET_MS = 2_400;
export const NOVA_MS = 5_000;
export const RESERVE_MAX = 22;
export const RESERVE_WAIT_MS = 3_600;
export const GHOST_DELAY_MS = 1_300;
export const GHOST_SHOT_MS = 1_350;

export interface TrailNode { x: number; y: number; ageMs: number; lifeMs: number }
export interface AnatomyState {
  places: Record<AnatomyPlace, AnatomyEnergy | null>;
  /** Highest level of that energy in the swarm; zero while it is away. */
  levels: Record<AnatomyPlace, number>;
  rewireMs: number;
  shots: number;
  hits: number;
  blows: number;
  guardMs: number;
  reserve: number;
  calmMs: number;
  walked: number;
  nodes: TrailNode[];
  past: TrailNode[];
  ghostMs: number;
}

export const createAnatomy = (): AnatomyState => ({
  places: { CORE: null, HALO: null, TRAIL: null }, levels: { CORE: 0, HALO: 0, TRAIL: 0 },
  rewireMs: 0, shots: 0, hits: 0, blows: 0, guardMs: 0, reserve: 0, calmMs: 0,
  walked: 0, nodes: [], past: [], ghostMs: 0,
});

interface Companion { energyId?: OrbiEnergyId; level: number }
/** Keeps levels up to date and seats newcomers in the first free place. */
export const syncAnatomy = (
  state: AnatomyState, swarm: readonly Companion[],
): { place: AnatomyPlace; energy: AnatomyEnergy }[] => {
  const seated: { place: AnatomyPlace; energy: AnatomyEnergy }[] = [];
  const best: Partial<Record<AnatomyEnergy, number>> = {};
  for (const { energyId, level } of swarm) {
    if (!isAnatomyEnergy(energyId)) continue;
    best[energyId] = Math.max(best[energyId] ?? 0, level);
    if (ANATOMY_PLACES.some((place) => state.places[place] === energyId)) continue;
    const place = ANATOMY_PLACES.find((item) => state.places[item] === null);
    if (!place) continue;
    state.places[place] = energyId;
    seated.push({ place, energy: energyId });
  }
  for (const place of ANATOMY_PLACES) {
    const energy = state.places[place];
    state.levels[place] = energy ? best[energy] ?? 0 : 0;
  }
  return seated;
};

/** Moves an energy to a place; whoever was there takes the one it leaves. */
export const seatEnergy = (state: AnatomyState, place: AnatomyPlace, energy: AnatomyEnergy): boolean => {
  const current = state.places[place];
  if (current === energy) return false;
  const from = ANATOMY_PLACES.find((item) => state.places[item] === energy);
  if (from) state.places[from] = current;
  state.places[place] = energy;
  state.rewireMs = REWIRE_MS;
  state.nodes = [];
  state.past = [];
  state.reserve = 0;
  state.guardMs = 0;
  return true;
};

/** The next energy the pilot owns, for a single tap on a place. */
export const nextSeatEnergy = (
  state: AnatomyState, place: AnatomyPlace, swarm: readonly Companion[],
): AnatomyEnergy | null => {
  const owned = ANATOMY_ENERGIES.filter((energy) => swarm.some((item) => item.energyId === energy));
  if (owned.length === 0) return null;
  const current = state.places[place];
  const index = current ? owned.indexOf(current) : -1;
  return owned[(index + 1) % owned.length];
};

/** The energy working in a place right now, or null. */
export const activeIn = (state: AnatomyState, place: AnatomyPlace): AnatomyEnergy | null =>
  state.rewireMs > 0 || state.levels[place] <= 0 ? null : state.places[place];

const powerOf = (state: AnatomyState, place: AnatomyPlace) => 1 + (state.levels[place] - 1) * 0.1;

export interface AnatomyShot {
  x: number; y: number; vx: number; vy: number;
  damage: number;
  pierceRemaining?: number;
  slowDurationMs?: number;
  pushMultiplier?: number;
  magneticPullRadius?: number;
  magneticPullStrength?: number;
}

/** Heart, at the muzzle. Returns true when a twin must strike from behind. */
export const shapeCoreShot = (state: AnatomyState, shot: AnatomyShot, moving: boolean): boolean => {
  switch (activeIn(state, "CORE")) {
    case "FOTON": shot.pierceRemaining = (shot.pierceRemaining ?? 0) + 1; break;
    case "HYDRO": shot.slowDurationMs = Math.max(shot.slowDurationMs ?? 0, 900); break;
    case "AERO": shot.pushMultiplier = Math.max((shot.pushMultiplier ?? 1) * 1.5, 2.2); break;
    case "MAGNE":
      shot.magneticPullRadius = Math.max(shot.magneticPullRadius ?? 0, 92);
      shot.magneticPullStrength = Math.max(shot.magneticPullStrength ?? 0, 7);
      break;
    case "KINETRIX":
      if (!moving) break;
      shot.vx *= 1.35;
      shot.vy *= 1.35;
      shot.pierceRemaining = (shot.pierceRemaining ?? 0) + 1;
      break;
    case "QUANTUM":
      state.shots += 1;
      return state.shots % 5 === 0;
    default: break;
  }
  return false;
};

export interface Burnable { burnMs?: number; burnTickMs?: number }
export interface CoreHit { leaps: boolean; heal: number }
/** Heart, on impact. */
export const landCoreHit = (state: AnatomyState, enemy: Burnable): CoreHit => {
  const energy = activeIn(state, "CORE");
  if (energy === "TERMO") enemy.burnMs = BURN_MS;
  if (energy !== "HYDRO" && energy !== "H2NOVA") return { leaps: false, heal: 0 };
  state.hits += 1;
  return {
    leaps: energy === "HYDRO" && state.hits % 3 === 0,
    heal: energy === "H2NOVA" && state.hits % 12 === 0 ? 1.4 * powerOf(state, "CORE") : 0,
  };
};

/** Heart, when an enemy falls. */
export const burstCoreKill = (
  state: AnatomyState, enemy: { x: number; y: number; maxHealth: number },
): GroundStrike | null => activeIn(state, "CORE") !== "ATON" ? null : {
  kind: "ANATOMY", x: enemy.x, y: enemy.y, halfWidth: 68, halfHeight: 68,
  damage: (4 + Math.min(30, enemy.maxHealth * 0.16)) * powerOf(state, "CORE"), healthShare: 0.05,
  playerDamage: 0,
};

export interface HaloBlow { damage: number; phased: boolean; dashRecoveryMs: number; nova: GroundStrike | null }
/** Halo, when a blow reaches ENERGY. */
export const absorbHaloBlow = (state: AnatomyState, damage: number, x: number, y: number): HaloBlow => {
  const result: HaloBlow = { damage, phased: false, dashRecoveryMs: 0, nova: null };
  const energy = activeIn(state, "HALO");
  state.calmMs = 0;
  if (energy === "QUANTUM") {
    state.blows += 1;
    if (state.blows % 4 === 0) return { ...result, damage: 0, phased: true };
  }
  if (energy === "KINETRIX") result.dashRecoveryMs = 3_200 * powerOf(state, "HALO");
  if (energy === "H2NOVA") {
    const spent = Math.min(state.reserve, damage);
    state.reserve -= spent;
    result.damage = damage - spent;
  }
  if (energy === "ATON" && state.guardMs <= 0) {
    state.guardMs = NOVA_MS;
    result.nova = {
      kind: "ANATOMY", x, y, halfWidth: 138, halfHeight: 138,
      damage: 14 * powerOf(state, "HALO"), healthShare: 0.22, playerDamage: 0,
    };
  }
  return result;
};

export interface AnatomyEnemy extends Burnable {
  id: string; x: number; y: number; size: number; maxHealth: number;
  isDead: boolean; isBoss: boolean; shootCooldown: number; slowTimer?: number;
  displacedUntilMs?: number;
}
export interface AnatomyHostileShot {
  x: number; y: number; vx: number; vy: number; damage: number; life: number;
  fromPlayer: boolean; color: string; sourceEnemyId?: string;
}
export interface AnatomyInput {
  deltaMs: number;
  nowMs: number;
  x: number;
  y: number;
  /** How far ENERGY moved in this step. */
  moved: number;
  dashing: boolean;
  enemies: readonly AnatomyEnemy[];
  shots: readonly AnatomyHostileShot[];
  items: readonly { x: number; y: number; consumed?: boolean }[];
}
export interface AnatomyStep {
  strikes: GroundStrike[];
  /** Ordinary impacts on one enemy: burns. */
  impacts: { enemy: AnatomyEnemy; damage: number }[];
  /** Shots fired by the past self. */
  ghosts: { x: number; y: number; vx: number; vy: number; damage: number }[];
  heal: number;
  dashRecoveryMs: number;
  /** ENERGY rides its own river. */
  boosted: boolean;
  /** A guard worked here: for a small flash. */
  guards: { x: number; y: number }[];
}

const nearest = (enemies: readonly AnatomyEnemy[], x: number, y: number, reach: number) => {
  let best: AnatomyEnemy | null = null;
  let gap = reach;
  for (const enemy of enemies) {
    if (enemy.isDead) continue;
    const distance = Math.hypot(enemy.x - x, enemy.y - y);
    if (distance < gap) { gap = distance; best = enemy; }
  }
  return best;
};

const stepBurns = (state: AnatomyState, input: AnatomyInput, step: AnatomyStep): void => {
  for (const enemy of input.enemies) {
    if (enemy.isDead || (enemy.burnMs ?? 0) <= 0) continue;
    enemy.burnMs = Math.max(0, (enemy.burnMs ?? 0) - input.deltaMs);
    enemy.burnTickMs = (enemy.burnTickMs ?? BURN_TICK_MS) - input.deltaMs;
    if (enemy.burnTickMs > 0) continue;
    enemy.burnTickMs += BURN_TICK_MS;
    const place = ANATOMY_PLACES.find((item) => state.places[item] === "TERMO");
    step.impacts.push({
      enemy, damage: (1.4 + enemy.maxHealth * (enemy.isBoss ? 0.0014 : 0.034)) * (place ? powerOf(state, place) : 1),
    });
  }
};

const stepHalo = (state: AnatomyState, input: AnatomyInput, step: AnatomyStep): void => {
  const energy = activeIn(state, "HALO");
  const { x, y, deltaMs } = input;
  const frames = deltaMs / 16.6;
  state.guardMs = Math.max(0, state.guardMs - deltaMs);
  state.calmMs += deltaMs;
  if (energy === "FOTON" || energy === "TERMO") {
    const reach = energy === "FOTON" ? DAZZLE_REACH : CORONA_REACH;
    for (const enemy of input.enemies) {
      if (enemy.isDead || Math.hypot(enemy.x - x, enemy.y - y) > reach + enemy.size) continue;
      if (energy === "TERMO") enemy.burnMs = Math.max(enemy.burnMs ?? 0, 1_100);
      else if (!enemy.isBoss && enemy.shootCooldown < 900) {
        enemy.shootCooldown = Math.max(enemy.shootCooldown + frames * 1.4, 40);
      }
    }
  }
  if (energy === "H2NOVA" && state.calmMs > RESERVE_WAIT_MS) {
    state.reserve = Math.min(RESERVE_MAX * powerOf(state, "HALO"), state.reserve + deltaMs * 0.0045);
  }
  if (energy !== "HYDRO" && energy !== "AERO" && energy !== "MAGNE") return;
  const reach = energy === "AERO" ? WHIRL_REACH : energy === "HYDRO" ? DROP_REACH : MAGNET_REACH;
  for (const shot of input.shots) {
    if (shot.fromPlayer || shot.life <= 0) continue;
    const dx = shot.x - x, dy = shot.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance > reach || distance < 1) continue;
    if (energy === "AERO") {
      // Only what is coming in is bent, always towards the side it already favours.
      if (dx * shot.vx + dy * shot.vy >= 0) continue;
      const turn = (dx * shot.vy - dy * shot.vx >= 0 ? 1 : -1) * -0.075 * frames;
      const cos = Math.cos(turn), sin = Math.sin(turn);
      const { vx, vy } = shot;
      shot.vx = vx * cos - vy * sin;
      shot.vy = vx * sin + vy * cos;
      continue;
    }
    if (state.guardMs > 0) break;
    const prey = energy === "MAGNE" ? nearest(input.enemies, x, y, 520) : null;
    if (energy === "MAGNE" && !prey) break;
    step.guards.push({ x: shot.x, y: shot.y });
    if (prey) {
      const gap = Math.hypot(prey.x - shot.x, prey.y - shot.y) || 1;
      state.guardMs = MAGNET_MS / powerOf(state, "HALO");
      shot.fromPlayer = true;
      shot.vx = (prey.x - shot.x) / gap * 7;
      shot.vy = (prey.y - shot.y) / gap * 7;
      shot.damage = (shot.damage * 1.6 + prey.maxHealth * 0.1) * powerOf(state, "HALO");
      shot.color = "#dde7f2";
    } else {
      state.guardMs = DROP_MS / powerOf(state, "HALO");
      shot.life = 0;
    }
    break;
  }
};

const stepTrail = (state: AnatomyState, input: AnatomyInput, step: AnatomyStep): void => {
  const energy = activeIn(state, "TRAIL");
  const { x, y, deltaMs, moved } = input;
  const frames = deltaMs / 16.6;
  for (let index = state.nodes.length - 1; index >= 0; index -= 1) {
    const node = state.nodes[index];
    node.ageMs += deltaMs;
    if (node.ageMs >= node.lifeMs) state.nodes.splice(index, 1);
  }
  if (!energy) return;
  const power = powerOf(state, "TRAIL");
  if (energy === "QUANTUM") {
    state.past.push({ x, y, ageMs: 0, lifeMs: GHOST_DELAY_MS });
    for (const node of state.past) node.ageMs += deltaMs;
    while (state.past.length > 1 && state.past[1].ageMs >= GHOST_DELAY_MS) state.past.shift();
    state.ghostMs -= deltaMs;
    const ghost = state.past[0];
    if (state.ghostMs > 0 || ghost.ageMs < GHOST_DELAY_MS) return;
    const prey = nearest(input.enemies, ghost.x, ghost.y, 400);
    if (!prey) return;
    state.ghostMs = GHOST_SHOT_MS / power;
    const gap = Math.hypot(prey.x - ghost.x, prey.y - ghost.y) || 1;
    step.ghosts.push({
      x: ghost.x, y: ghost.y, vx: (prey.x - ghost.x) / gap * 7.5, vy: (prey.y - ghost.y) / gap * 7.5,
      damage: (9 + (prey.isBoss ? 8 : prey.maxHealth * 0.16)) * power,
    });
    return;
  }
  state.walked += moved;
  if (energy === "KINETRIX") {
    step.dashRecoveryMs += moved * 2.1 * power;
    if (input.dashing && state.walked >= 62) {
      state.walked = 0;
      step.strikes.push({
        kind: "ANATOMY", x, y, halfWidth: 66, halfHeight: 66,
        damage: 14 * power, healthShare: 0.26, playerDamage: 0,
      });
    }
    return;
  }
  const spaced = energy === "ATON" ? MINE_STEP : energy === "H2NOVA" ? BUBBLE_STEP : TRAIL_STEP;
  const limit = energy === "ATON" || energy === "H2NOVA" ? MINE_LIMIT : TRAIL_LIMIT;
  if (state.walked >= spaced) {
    state.walked = 0;
    state.nodes.push({ x, y, ageMs: 0,
      lifeMs: energy === "ATON" ? MINE_LIFE_MS : energy === "H2NOVA" ? BUBBLE_LIFE_MS : TRAIL_LIFE_MS });
    if (state.nodes.length > limit) state.nodes.shift();
  }
  if (energy === "H2NOVA") {
    const index = state.nodes.findIndex((node) =>
      node.ageMs > BUBBLE_ARM_MS && Math.hypot(node.x - x, node.y - y) < 36);
    if (index < 0) return;
    step.guards.push(state.nodes[index]);
    state.nodes.splice(index, 1);
    step.heal += BUBBLE_HEAL * power;
    return;
  }
  if (energy === "FOTON") {
    for (const item of input.items as { x: number; y: number; consumed?: boolean }[]) {
      if (item.consumed || !state.nodes.some((node) => Math.hypot(node.x - item.x, node.y - item.y) < 104)) continue;
      const gap = Math.hypot(x - item.x, y - item.y) || 1;
      const pull = Math.min(gap, 7.5 * frames);
      item.x += (x - item.x) / gap * pull;
      item.y += (y - item.y) / gap * pull;
    }
    return;
  }
  if (energy === "HYDRO") {
    step.boosted = state.nodes.some((node) => node.ageMs > 520 && Math.hypot(node.x - x, node.y - y) < 30);
  }
  for (const enemy of input.enemies) {
    if (enemy.isDead) continue;
    const reach = (energy === "ATON" ? 44 : TRAIL_REACH) + enemy.size;
    const index = state.nodes.findIndex((node) =>
      (energy !== "ATON" || node.ageMs > MINE_ARM_MS) &&
      Math.abs(node.x - enemy.x) < reach && Math.abs(node.y - enemy.y) < reach &&
      Math.hypot(node.x - enemy.x, node.y - enemy.y) < reach);
    if (index < 0) continue;
    const node = state.nodes[index];
    if (energy === "ATON") {
      state.nodes.splice(index, 1);
      step.strikes.push({
        kind: "ANATOMY", x: node.x, y: node.y, halfWidth: 92, halfHeight: 92,
        damage: 22 * power, healthShare: 0.36, playerDamage: 0,
      });
      continue;
    }
    if (energy === "TERMO") enemy.burnMs = Math.max(enemy.burnMs ?? 0, 1_700);
    if (enemy.isBoss) continue;
    if (energy === "HYDRO") enemy.slowTimer = Math.max(enemy.slowTimer ?? 0, 520);
    if (energy === "MAGNE") {
      enemy.slowTimer = Math.max(enemy.slowTimer ?? 0, 700);
      enemy.x += (node.x - enemy.x) * Math.min(1, 0.14 * frames);
      enemy.y += (node.y - enemy.y) * Math.min(1, 0.14 * frames);
      displace(enemy, input.nowMs);
    }
    if (energy === "AERO") {
      const gap = Math.hypot(enemy.x - node.x, enemy.y - node.y) || 1;
      enemy.x += (enemy.x - node.x) / gap * 5.2 * frames;
      enemy.y += (enemy.y - node.y) / gap * 5.2 * frames;
      displace(enemy, input.nowMs);
    }
  }
};

export const stepAnatomy = (state: AnatomyState, input: AnatomyInput): AnatomyStep => {
  const step: AnatomyStep = {
    strikes: [], impacts: [], ghosts: [], heal: 0, dashRecoveryMs: 0, boosted: false, guards: [],
  };
  if (input.deltaMs <= 0) return step;
  state.rewireMs = Math.max(0, state.rewireMs - input.deltaMs);
  stepBurns(state, input, step);
  stepHalo(state, input, step);
  stepTrail(state, input, step);
  return step;
};
