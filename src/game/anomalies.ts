/**
 * ES-19D — ANOMALÍAS CON CLÁUSULA.
 *
 * Some gates lead through a universe where one rule is different. The gate says
 * which rule and what it pays; flying in is signing. It lasts one sector and
 * the reward comes when the sector ends.
 *
 * Simulation only: no DOM and no Math.random. It never decides a death: damage
 * leaves as impacts or ordinary shots through the engine's single pipeline.
 */
import { displace } from "./crossfire";
import type { InfiniteMutator } from "./infiniteSectorDirector";
import type { MissionKind } from "./sectorMissions";
import type { WorldLawId } from "./worldLaws";

type Bilingual = Readonly<Record<"es" | "en", string>>;
export type AnomalyId =
  | "KINETIC" | "HEAVY_LIGHT" | "SPIN" | "SLOW_LIGHT" | "TIDE_CLOCK" | "SHORT_LIGHT"
  | "HARVEST" | "LAST_BREATH" | "CENTRE" | "ALTERNATING" | "GIANTS" | "MINIATURE";
export type AnomalyReward = "UPGRADES" | "CORES" | "CREDITS";
export const ANOMALY_UPGRADES = 2;
export const ANOMALY_CORES = 5;
export const ANOMALY_CREDITS = 60;
export const REWARD_TEXT: Readonly<Record<AnomalyReward, Bilingual>> = {
  UPGRADES: { es: `+${ANOMALY_UPGRADES} mejoras`, en: `+${ANOMALY_UPGRADES} upgrades` },
  CORES: { es: `+${ANOMALY_CORES} núcleos ORBI`, en: `+${ANOMALY_CORES} ORBI cores` },
  CREDITS: { es: `+${ANOMALY_CREDITS} Nano Créditos`, en: `+${ANOMALY_CREDITS} Nano Credits` },
};

export interface Anomaly {
  id: AnomalyId;
  name: Bilingual;
  rule: Bilingual;
  /** The same rule for a gate, in a few words. */
  short: Bilingual;
  reward: AnomalyReward;
  color: string;
  /** What it must never meet in the same sector. */
  avoids: readonly (InfiniteMutator | WorldLawId | MissionKind)[];
}
const anomaly = (
  id: AnomalyId, color: string, reward: AnomalyReward, avoids: Anomaly["avoids"],
  name: Bilingual, short: Bilingual, rule: Bilingual,
): Anomaly => ({ id, color, reward, avoids, name, short, rule });

export const ANOMALIES: readonly Anomaly[] = [
  anomaly("KINETIC", "#fde047", "CORES", ["ELECTRICAL_STORM", "GRAVITY"],
    { es: "Universo cinético", en: "Kinetic universe" },
    { es: "Solo dispara quien se mueve", en: "Only movers shoot" },
    { es: "Tus ORBI solo disparan mientras te mueves, y más rápido", en: "Your ORBI only fire while you move, and faster" }),
  anomaly("HEAVY_LIGHT", "#fb923c", "UPGRADES", ["MAGNETIC_DRIFT", "CONVEYOR", "GRAVITY"],
    { es: "Luz pesada", en: "Heavy light" },
    { es: "Los disparos caen", en: "Shots fall" },
    { es: "Todos los disparos pesan y caen: los tuyos y los de ellos", en: "Every shot has weight and falls: yours and theirs" }),
  anomaly("SPIN", "#c084fc", "CREDITS", ["FORMATION_DISRUPTION"],
    { es: "Órbita desbocada", en: "Runaway orbit" },
    { es: "Tu formación gira sola", en: "Your formation spins" },
    { es: "Tu formación gira sola y golpea lo que toca", en: "Your formation spins by itself and strikes what it touches" }),
  anomaly("SLOW_LIGHT", "#93c5fd", "CORES", ["REDUCED_VISIBILITY"],
    { es: "Luz lenta", en: "Slow light" },
    { es: "La luz va a la mitad", en: "Light at half speed" },
    { es: "Todos los disparos viajan a media velocidad", en: "Every shot travels at half speed" }),
  anomaly("TIDE_CLOCK", "#5eead4", "UPGRADES", ["ACCELERATED_ENEMIES"],
    { es: "El tiempo respira", en: "Time breathes" },
    { es: "El tiempo va y viene", en: "Time ebbs and flows" },
    { es: "El tiempo se acelera y se frena en oleadas", en: "Time speeds up and slows down in waves" }),
  anomaly("SHORT_LIGHT", "#fca5a5", "CREDITS", ["REDUCED_VISIBILITY"],
    { es: "Horizonte cercano", en: "Near horizon" },
    { es: "Tiro corto, golpe doble", en: "Short range, double hit" },
    { es: "Tus disparos llegan a la mitad y golpean casi el doble", en: "Your shots reach half as far and hit almost twice as hard" }),
  anomaly("HARVEST", "#86efac", "UPGRADES", ["FRAGILE_SWARM", "HEAT", "ELECTRICAL_STORM"],
    { es: "Escudo de cosecha", en: "Harvest shield" },
    { es: "Solo cura quien vence", en: "Only wins heal" },
    { es: "Nada recupera tu escudo, salvo derrotar enemigos", en: "Nothing restores your shield except defeating foes" }),
  anomaly("LAST_BREATH", "#f0abfc", "CORES", ["DOUBLE_THREAT"],
    { es: "Último aliento", en: "Last breath" },
    { es: "Los caídos disparan", en: "The fallen shoot" },
    { es: "Cada caído suelta un último disparo lento hacia ti", en: "Each fallen foe lets go one last slow shot at you" }),
  anomaly("CENTRE", "#818cf8", "CREDITS", ["MAGNETIC_DRIFT", "GRAVITY", "CONVEYOR"],
    { es: "Eres el centro", en: "You are the centre" },
    { es: "Todo cae hacia ti", en: "Everything falls to you" },
    { es: "Enemigos y cristales caen hacia ti", en: "Foes and crystals fall towards you" }),
  anomaly("ALTERNATING", "#67e8f9", "UPGRADES", ["FORMATION_DISRUPTION"],
    { es: "Corriente alterna", en: "Alternating current" },
    { es: "La formación cambia sola", en: "Formation shifts alone" },
    { es: "Tu formación cambia sola cada siete segundos", en: "Your formation changes by itself every seven seconds" }),
  anomaly("GIANTS", "#fdba74", "CORES", ["ELITE_BURST", "REGENERATIVE_ENEMIES"],
    { es: "Universo gigante", en: "Giant universe" },
    { es: "Enemigos gigantes", en: "Giant foes" },
    { es: "Los enemigos son enormes, lentos y mucho más duros", en: "Foes are huge, slow and much tougher" }),
  anomaly("MINIATURE", "#d9f99d", "CREDITS", ["ACCELERATED_ENEMIES", "REDUCED_VISIBILITY"],
    { es: "Universo diminuto", en: "Tiny universe" },
    { es: "Enemigos diminutos", en: "Tiny foes" },
    { es: "Los enemigos son diminutos, frágiles y muy rápidos", en: "Foes are tiny, frail and very fast" }),
];
export const ANOMALY_BY_ID: ReadonlyMap<AnomalyId, Anomaly> = new Map(ANOMALIES.map((item) => [item.id, item]));

/** Every other sector one of the risky gates is an anomaly. */
export const holdsAnomaly = (sector: number): boolean => sector >= 3 && sector % 2 === 1;

export interface AnomalyScene {
  mutators: readonly InfiniteMutator[];
  law: WorldLawId;
  mission: MissionKind | null;
}
export const isCompatible = (item: Anomaly, { mutators, law, mission }: AnomalyScene): boolean =>
  !item.avoids.some((thing) => thing === law || thing === mission || (mutators as readonly string[]).includes(thing));

/** All twelve go around before one repeats; the seed only decides where a run starts. */
export const offerAnomaly = (sector: number, seed: number, scene: AnomalyScene): Anomaly | null => {
  if (!holdsAnomaly(sector)) return null;
  const turn = Math.abs(Math.trunc(seed)) + (sector - 3) / 2 * 5;
  for (let step = 0; step < ANOMALIES.length; step += 1) {
    const item = ANOMALIES[(turn + step) % ANOMALIES.length];
    if (isCompatible(item, scene)) return item;
  }
  return null;
};

interface Body { x: number; y: number }
export interface AnomalyFoe extends Body {
  size: number; health: number; maxHealth: number; speed: number; isDead: boolean; isBoss: boolean;
  milestoneKind?: unknown; echo?: unknown; thief?: unknown; corrupt?: unknown; cartographer?: unknown;
}
export interface AnomalyShot extends Body {
  vx: number; vy: number; damage: number; life: number; maxLife: number; fromPlayer: boolean; id: string;
}
export interface AnomalyState {
  id: AnomalyId | null;
  sector: number;
  ageMs: number;
  clockMs: number;
  stillMs: number;
  /** How far the formation has turned by itself. */
  angle: number;
  seen: WeakSet<object>;
}
export const createAnomaly = (id: AnomalyId | null = null, sector = 0): AnomalyState =>
  ({ id, sector, ageMs: 0, clockMs: 0, stillMs: 0, angle: 0, seen: new WeakSet() });

export const KINETIC_PATIENCE_MS = 260;
export const KINETIC_FIRE = 1.45;
/** How fast the cooldown of an ORBI runs. */
export const anomalyFireRate = (state: AnomalyState): number =>
  state.id !== "KINETIC" ? 1 : state.stillMs > KINETIC_PATIENCE_MS ? 0 : KINETIC_FIRE;

export const TIDE_PERIOD_MS = 7_600;
/** From a little more than half speed to almost half more, and the same on average. */
export const anomalyClock = (state: AnomalyState): number =>
  state.id === "TIDE_CLOCK" ? 1 + 0.42 * Math.sin(state.ageMs / TIDE_PERIOD_MS * Math.PI * 2) : 1;

export const ALTERNATE_MS = 7_000;
export const ALTERNATE_WARNING_MS = 1_300;
export const HARVEST_HEAL = 1.6;
/** What a source of shield is worth: only victories count while harvesting. */
export const anomalyHeals = (state: AnomalyState): boolean => state.id !== "HARVEST";

export interface AnomalyInput {
  deltaMs: number;
  nowMs: number;
  pilot: Body;
  /** Pixels walked in this step. */
  moved: number;
  members: readonly (Body & { size: number })[];
  enemies: readonly AnomalyFoe[];
  shots: readonly AnomalyShot[];
  items: readonly (Body & { consumed?: boolean })[];
}
export interface AnomalyStep<E extends AnomalyFoe = AnomalyFoe> {
  impacts: { enemy: E; damage: number }[];
  /** Time for the next formation. */
  shift: boolean;
}

const isGuest = (enemy: AnomalyFoe) =>
  Boolean(enemy.isBoss || enemy.milestoneKind || enemy.echo || enemy.thief || enemy.corrupt || enemy.cartographer);
const resize = (enemy: AnomalyFoe, size: number, health: number, speed: number) => {
  enemy.size = Math.max(7, enemy.size * size);
  enemy.health *= health;
  enemy.maxHealth *= health;
  enemy.speed *= speed;
};

export const stepAnomaly = <E extends AnomalyFoe>(
  state: AnomalyState, input: AnomalyInput & { enemies: readonly E[] },
): AnomalyStep<E> => {
  const step: AnomalyStep<E> = { impacts: [], shift: false };
  const { deltaMs, pilot } = input;
  if (!state.id || deltaMs <= 0) return step;
  const frames = deltaMs / 16.6;
  state.ageMs += deltaMs;
  state.stillMs = input.moved / frames > 0.8 ? 0 : state.stillMs + deltaMs;
  /** Things that have just entered this universe. */
  const arrive = <T extends object>(things: readonly T[], welcome: (thing: T) => void) => {
    for (const thing of things) {
      if (state.seen.has(thing)) continue;
      state.seen.add(thing);
      welcome(thing);
    }
  };
  switch (state.id) {
    case "HEAVY_LIGHT":
      for (const shot of input.shots) {
        // Lava patches and mines lie on the ground: they are not shots.
        if (!state.seen.has(shot) && Math.hypot(shot.vx, shot.vy) < 0.6) continue;
        state.seen.add(shot);
        shot.vy += (shot.fromPlayer ? 0.075 : 0.034) * frames;
      }
      break;
    case "SLOW_LIGHT":
      arrive(input.shots, (shot) => {
        if (Math.hypot(shot.vx, shot.vy) < 0.6) return;
        shot.vx *= 0.5; shot.vy *= 0.5; shot.life *= 1.9; shot.maxLife *= 1.9;
      });
      break;
    case "SHORT_LIGHT":
      arrive(input.shots, (shot) => {
        if (!shot.fromPlayer || shot.life < 60) return;
        shot.life *= 0.4; shot.maxLife *= 0.4; shot.damage *= 1.9;
      });
      break;
    case "SPIN":
      state.angle += deltaMs * 0.0026;
      state.clockMs += deltaMs;
      if (state.clockMs < 240) break;
      state.clockMs = 0;
      for (const enemy of input.enemies) {
        if (enemy.isDead || !input.members.some((member) =>
          Math.hypot(member.x - enemy.x, member.y - enemy.y) < member.size + enemy.size + 5)) continue;
        step.impacts.push({ enemy, damage: 3 + (enemy.isBoss ? 3 : enemy.maxHealth * 0.05) });
      }
      break;
    case "CENTRE":
      for (const enemy of input.enemies) {
        const gap = Math.hypot(pilot.x - enemy.x, pilot.y - enemy.y);
        if (enemy.isDead || enemy.isBoss || gap < 60) continue;
        enemy.x += (pilot.x - enemy.x) / gap * 0.42 * frames;
        enemy.y += (pilot.y - enemy.y) / gap * 0.42 * frames;
        displace(enemy, input.nowMs);
      }
      for (const item of input.items) {
        const gap = Math.hypot(pilot.x - item.x, pilot.y - item.y);
        if (item.consumed || gap < 8) continue;
        item.x += (pilot.x - item.x) / gap * Math.min(gap, 2.6 * frames);
        item.y += (pilot.y - item.y) / gap * Math.min(gap, 2.6 * frames);
      }
      break;
    case "ALTERNATING":
      state.clockMs += deltaMs;
      if (state.clockMs < ALTERNATE_MS) break;
      state.clockMs = 0;
      step.shift = true;
      break;
    case "GIANTS":
      arrive(input.enemies, (enemy) => { if (!isGuest(enemy)) resize(enemy, 1.6, 1.8, 0.72); });
      break;
    case "MINIATURE":
      arrive(input.enemies, (enemy) => { if (!isGuest(enemy)) resize(enemy, 0.6, 0.55, 1.28); });
      break;
  }
  return step;
};

export const LAST_BREATH_GAP_MS = 320;
export interface LastBreath extends Body { vx: number; vy: number; damage: number }
/** An enemy fell. Returns the shot it lets go, if this universe allows it. */
export const lastBreath = (state: AnomalyState, fallen: Body, pilot: Body): LastBreath | null => {
  if (state.id !== "LAST_BREATH" || state.ageMs - state.clockMs < LAST_BREATH_GAP_MS) return null;
  const gap = Math.hypot(pilot.x - fallen.x, pilot.y - fallen.y);
  // Too close to be fair: there would be no time to see it.
  if (gap < 90) return null;
  state.clockMs = state.ageMs;
  return { x: fallen.x, y: fallen.y, vx: (pilot.x - fallen.x) / gap * 2, vy: (pilot.y - fallen.y) / gap * 2, damage: 6 };
};
