/**
 * ES-26A — PACTO DE DOS.
 *
 * Two ORBI of different energies agree to be one for twenty seconds: a double
 * star that fights beside ENERGY with a power neither of them has alone. The
 * price is plain: the swarm loses both of them meanwhile. Afterwards they come
 * back being exactly who they were, because it is themselves who were kept, not
 * a copy.
 *
 * Simulation only: no DOM and no Math.random. It may move, slow or push the
 * bodies it receives; damage always leaves as an impact or a ground strike.
 */
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import type { OrbiEnergyId } from "./types";
import type { GroundStrike } from "./worldLaws";

type Bilingual = Readonly<Record<"es" | "en", string>>;
interface Point { x: number; y: number }
export type PactId = "STAR" | "COMET" | "METEOR" | "PULSAR" | "QUASAR" | "WORLD";
export interface PactSpec {
  id: PactId;
  pair: readonly [OrbiEnergyId, OrbiEnergyId];
  name: Bilingual;
  does: Bilingual;
  color: string;
  reach: number;
}
const pact = (id: PactId, a: OrbiEnergyId, b: OrbiEnergyId, color: string, reach: number, es: [string, string], en: [string, string]): PactSpec =>
  ({ id, pair: [a, b], color, reach, name: { es: es[0], en: en[0] }, does: { es: es[1], en: en[1] } });
/** Every one of the nine energies has somebody to join. */
export const PACTS: readonly PactSpec[] = [
  pact("STAR", "FOTON", "H2NOVA", "#ffe27a", 112, ["Estrella naciente", "Su luz quema los disparos que se te acercan"], ["Newborn star", "Its light burns the shots that come near you"]),
  pact("COMET", "HYDRO", "AERO", "#8fe9ff", 34, ["Cometa", "Cruza el espacio y congela lo que atraviesa"], ["Comet", "It crosses space and freezes whatever it goes through"]),
  pact("METEOR", "TERMO", "KINETRIX", "#ff9a4d", 88, ["Meteoro", "Embiste al enemigo más fuerte una y otra vez"], ["Meteor", "It rams the strongest enemy again and again"]),
  pact("PULSAR", "MAGNE", "KINETRIX", "#d6c4ff", 235, ["Púlsar", "Dos haces giran como un faro y barren todo"], ["Pulsar", "Two beams turn like a lighthouse and sweep everything"]),
  pact("QUASAR", "ATON", "QUANTUM", "#f3a6ff", 430, ["Cuásar", "Su chorro atraviesa a todos los que estén en línea"], ["Quasar", "Its jet goes through everyone standing in line"]),
  pact("WORLD", "HYDRO", "TERMO", "#8affc1", 104, ["Mundo vivo", "Te devuelve escudo y aparta a quien se acerque"], ["Living world", "It gives you shield back and keeps everyone away"]),
];
export const pactOf = (id: PactId): PactSpec => PACTS.find((one) => one.id === id)!;

export const PACT_MS = 20_000;
export const PACT_REST_MS = 45_000;
/** The offer does not jump from one pair to another while a finger is on its way. */
export const OFFER_HOLD_MS = 6_000;
/** Somebody always stays with ENERGY. */
export const PACT_CREW = 5;
export const PACT_FIRST_SECTOR = 2;
export const PACT_NOTICE_MS = 5_200;

export interface PactMember extends Point { id: string; energyId?: OrbiEnergyId; level: number }
export interface PactHero<M extends PactMember = PactMember> extends Point {
  id: PactId;
  crew: readonly [M, M];
  power: number;
  ageMs: number;
  clockMs: number;
  /** Heading of the comet and the meteor, or turn of the beams. */
  angle: number;
  /** Who was touched and when, so one pass is one blow. */
  touched: Map<string, number>;
  act: (Point & { angle: number; ageMs: number }) | null;
}
export interface PactState<M extends PactMember = PactMember> {
  hero: PactHero<M> | null;
  restMs: number;
  offer: PactId | null;
  offerMs: number;
  sealed: Partial<Record<PactId, number>>;
  /** Cores that arrived for somebody who was away. */
  waiting: { energy: OrbiEnergyId; density: number }[];
  notice: { id: PactId; ageMs: number } | null;
}
export const createPact = <M extends PactMember = PactMember>(): PactState<M> =>
  ({ hero: null, restMs: 0, offer: null, offerMs: 0, sealed: {}, waiting: [], notice: null });

export interface PactScene { sector: number; fighting: boolean; boss: boolean; foes: number; shots: number; shieldShare: number }

const strongest = <M extends PactMember>(members: readonly M[], energy: OrbiEnergyId): M | null =>
  members.reduce<M | null>((best, one) => one.energyId === energy && (!best || one.level > best.level) ? one : best, null);
export const pactCrew = <M extends PactMember>(id: PactId, members: readonly M[]): readonly [M, M] | null => {
  const [first, second] = pactOf(id).pair, a = strongest(members, first), b = strongest(members, second);
  return a && b ? [a, b] : null;
};

/** What each one is good for right now. The same scene always gives the same order. */
const fits: Readonly<Record<PactId, (scene: PactScene) => number>> = {
  WORLD: ({ shieldShare }) => shieldShare < 0.45 ? 9 : shieldShare < 0.7 ? 4 : 1,
  STAR: ({ shots }) => shots >= 14 ? 8 : shots >= 6 ? 5 : 2,
  METEOR: ({ boss, foes }) => boss ? 7 : foes <= 5 ? 5 : 3,
  QUASAR: ({ boss, foes }) => boss ? 6 : foes >= 8 ? 4 : 3,
  COMET: ({ boss, foes }) => boss ? 2 : foes >= 9 ? 7 : 4,
  PULSAR: ({ boss, foes }) => boss ? 3 : foes >= 6 ? 6 : 3,
};
/** One pair at a time: the one that helps most, and among equals the one that was asked least. */
export const offerPact = (state: PactState, members: readonly PactMember[], scene: PactScene, deltaMs: number): PactId | null => {
  const free = !state.hero && state.restMs <= 0 && scene.fighting && scene.sector >= PACT_FIRST_SECTOR &&
    members.length >= PACT_CREW + 2 && (scene.boss || scene.foes >= 2);
  if (!free) { state.offer = null; state.offerMs = 0; return null; }
  state.offerMs += deltaMs;
  if (state.offer && state.offerMs < OFFER_HOLD_MS && pactCrew(state.offer, members)) return state.offer;
  const score = (id: PactId) => fits[id](scene) - 3 * (state.sealed[id] ?? 0);
  const best = PACTS.filter(({ id }) => pactCrew(id, members)).sort((a, b) => score(b.id) - score(a.id))[0]?.id ?? null;
  if (best !== state.offer) state.offerMs = 0;
  state.offer = best;
  return best;
};

/** They leave the swarm as they are and are kept until the end. The caller takes them out. */
export const sealPact = <M extends PactMember>(state: PactState<M>, members: readonly M[], pilot: Point): PactHero<M> | null => {
  const id = state.offer, crew = id && !state.hero ? pactCrew(id, members) : null;
  if (!id || !crew) return null;
  state.offer = null;
  state.offerMs = 0;
  state.sealed[id] = (state.sealed[id] ?? 0) + 1;
  state.notice = { id, ageMs: 0 };
  const x = (crew[0].x + crew[1].x) / 2, y = (crew[0].y + crew[1].y) / 2;
  return state.hero = { id, crew, x, y, power: 1 + 0.07 * (crew[0].level + crew[1].level - 2), ageMs: 0, clockMs: 700,
    angle: Math.atan2(y - pilot.y, x - pilot.x), touched: new Map(), act: null };
};
/** The pact ends, by time or because the scene changes. Whoever comes back is the one who left. */
export const breakPact = <M extends PactMember>(state: PactState<M>): PactHero<M> | null => {
  const { hero } = state;
  if (!hero) return null;
  state.hero = null;
  state.restMs = PACT_REST_MS;
  return hero;
};
export const isPacted = (state: PactState, energy: OrbiEnergyId): boolean =>
  state.hero?.crew.some(({ energyId }) => energyId === energy) ?? false;

export interface PactFoe extends Point { id: string; size: number; health: number; maxHealth: number; isDead: boolean; isBoss: boolean; slowTimer?: number }
export interface PactShot extends Point { fromPlayer: boolean; life: number }
export interface PactStep<F, M extends PactMember> {
  impacts: { foe: F; damage: number }[];
  strikes: GroundStrike[];
  burned: Point[];
  shield: number;
  done: PactHero<M> | null;
}
const SPEED: Readonly<Record<PactId, number>> = { STAR: 5, COMET: 8.4, METEOR: 11, PULSAR: 2.1, QUASAR: 4.4, WORLD: 5 };
export const BEAM_TURN = 0.0024;
const TOUCH_AGAIN_MS = 620;

export const stepPact = <F extends PactFoe, M extends PactMember>(
  state: PactState<M>, input: { deltaMs: number; pilot: Point; foes: readonly F[]; shots: readonly PactShot[] },
): PactStep<F, M> => {
  const step: PactStep<F, M> = { impacts: [], strikes: [], burned: [], shield: 0, done: null }, { deltaMs, pilot } = input;
  if (state.notice && (state.notice.ageMs += deltaMs) > PACT_NOTICE_MS) state.notice = null;
  const { hero } = state;
  if (!hero) { state.restMs = Math.max(0, state.restMs - deltaMs); return step; }
  hero.ageMs += deltaMs;
  if (hero.act && (hero.act.ageMs += deltaMs) > 460) hero.act = null;
  if (hero.ageMs >= PACT_MS) { step.done = breakPact(state); return step; }
  hero.clockMs -= deltaMs;
  const frames = deltaMs / (1_000 / 60), { id, power } = hero, { reach } = pactOf(id);
  const foes = input.foes.filter(({ isDead }) => !isDead);
  const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const hurt = (foe: F, floor: number, part: number) =>
    step.impacts.push({ foe, damage: (floor + (foe.isBoss ? floor * 0.4 : Math.min(60, foe.maxHealth * part))) * power });
  const go = (x: number, y: number, pace: number): number => {
    const far = Math.hypot(x - hero.x, y - hero.y), move = Math.min(far, pace * frames);
    if (far > 0.01) { hero.x += (x - hero.x) / far * move; hero.y += (y - hero.y) / far * move; }
    return far - move;
  };
  const once = (foe: F): boolean => {
    if (hero.ageMs - (hero.touched.get(foe.id) ?? -9e9) < TOUCH_AGAIN_MS) return false;
    hero.touched.set(foe.id, hero.ageMs);
    return true;
  };
  const away = (foe: Point, pace: number) => {
    const far = gap(foe, hero) || 1;
    foe.x += (foe.x - hero.x) / far * pace * frames;
    foe.y += (foe.y - hero.y) / far * pace * frames;
  };
  const beside = (radius: number, turn: number) => go(pilot.x + Math.cos(hero.ageMs * turn + 2.4) * radius, pilot.y + Math.sin(hero.ageMs * turn + 2.4) * radius, SPEED[id]);
  /** The boss if there is one, and otherwise whoever has most life left. */
  const mighty = foes.reduce<F | null>((best, foe) =>
    !best || (foe.isBoss === best.isBoss ? foe.health > best.health : foe.isBoss) ? foe : best, null);
  switch (id) {
    case "STAR":
      beside(66, 0.0011);
      for (const shot of input.shots) {
        if (shot.fromPlayer || shot.life <= 0 || gap(shot, hero) > reach) continue;
        shot.life = 0;
        step.burned.push({ x: shot.x, y: shot.y });
      }
      if (hero.clockMs <= 0) {
        hero.clockMs = 900;
        hero.act = { x: hero.x, y: hero.y, angle: 0, ageMs: 0 };
        for (const foe of foes) if (gap(foe, hero) < reach + foe.size) hurt(foe, 9, 0.06);
      }
      break;
    case "WORLD":
      beside(62, 0.0009);
      if (gap(pilot, hero) < reach) step.shield = 1.7 * power * deltaMs / 1_000;
      for (const foe of foes) if (!foe.isBoss && gap(foe, hero) < reach + foe.size) away(foe, 2.2);
      if (hero.clockMs <= 0) {
        hero.clockMs = 2_200;
        hero.act = { x: hero.x, y: hero.y, angle: 0, ageMs: 0 };
        for (const foe of foes) if (gap(foe, hero) < reach * 1.25 + foe.size) { hurt(foe, 12, 0.08); foe.slowTimer = Math.max(foe.slowTimer ?? 0, 900); }
      }
      break;
    case "COMET": {
      // It flies straight, past whoever it aimed at, and only then looks for another way through.
      const out = hero.x < 24 || hero.y < 24 || hero.x > WORLD_WIDTH - 24 || hero.y > WORLD_HEIGHT - 24 || gap(hero, pilot) > 620;
      if (hero.clockMs <= 0 || out) {
        const crowd = foes.filter((foe) => gap(foe, pilot) < 520);
        const aim = crowd.reduce<F | null>((best, foe) => !best || gap(foe, hero) > gap(best, hero) ? foe : best, null) ?? pilot;
        hero.angle = Math.atan2(aim.y - hero.y, aim.x - hero.x);
        hero.clockMs = Math.max(420, (gap(aim, hero) + 130) / SPEED.COMET * (1_000 / 60));
      }
      hero.x = Math.max(16, Math.min(WORLD_WIDTH - 16, hero.x + Math.cos(hero.angle) * SPEED.COMET * frames));
      hero.y = Math.max(16, Math.min(WORLD_HEIGHT - 16, hero.y + Math.sin(hero.angle) * SPEED.COMET * frames));
      for (const foe of foes) if (gap(foe, hero) < reach + foe.size && once(foe)) {
        hurt(foe, 13, 0.16);
        foe.slowTimer = Math.max(foe.slowTimer ?? 0, 1_500);
      }
      break;
    }
    case "METEOR": {
      if (!mighty) { beside(60, 0.0016); break; }
      if (hero.clockMs > 0) {
        // It climbs away to take a run.
        const back = Math.atan2(hero.y - mighty.y, hero.x - mighty.x);
        go(mighty.x + Math.cos(back) * 190, mighty.y + Math.sin(back) * 190, SPEED.METEOR * 0.62);
        hero.angle = Math.atan2(mighty.y - hero.y, mighty.x - hero.x);
        break;
      }
      hero.angle = Math.atan2(mighty.y - hero.y, mighty.x - hero.x);
      if (go(mighty.x, mighty.y, SPEED.METEOR) < mighty.size + 14) {
        step.strikes.push({ kind: "ANATOMY", x: hero.x, y: hero.y, halfWidth: reach, halfHeight: reach, damage: 26 * power, healthShare: 0.2, playerDamage: 0 });
        hero.act = { x: hero.x, y: hero.y, angle: hero.angle, ageMs: 0 };
        hero.clockMs = 1_050;
      }
      break;
    }
    case "PULSAR": {
      // It leans towards the crowd and never leaves the sight of ENERGY: a lighthouse is for whoever is near.
      const crowd = foes.filter((foe) => gap(foe, pilot) < 380);
      if (crowd.length > 0) {
        const cx = crowd.reduce((sum, { x }) => sum + x, 0) / crowd.length - pilot.x, cy = crowd.reduce((sum, { y }) => sum + y, 0) / crowd.length - pilot.y;
        const far = Math.hypot(cx, cy) || 1, lean = Math.min(1, 118 / far);
        go(pilot.x + cx * lean, pilot.y + cy * lean, Math.max(SPEED.PULSAR, (gap(hero, pilot) - 118) * 0.1));
      } else beside(70, 0.001);
      hero.angle += BEAM_TURN * deltaMs;
      for (const foe of foes) {
        const far = gap(foe, hero);
        if (far > reach + foe.size) continue;
        const side = Math.abs((foe.x - hero.x) * Math.sin(hero.angle) - (foe.y - hero.y) * Math.cos(hero.angle));
        if (side < 9 + foe.size && once(foe)) hurt(foe, 11, 0.1);
        if (!foe.isBoss && far > 70) away(foe, -0.5);
      }
      break;
    }
    case "QUASAR":
      beside(68, 0.0007);
      if (mighty) hero.angle = Math.atan2(mighty.y - hero.y, mighty.x - hero.x);
      if (hero.clockMs <= 0 && mighty && gap(mighty, hero) < reach + mighty.size) {
        hero.clockMs = 1_500;
        hero.act = { x: hero.x, y: hero.y, angle: hero.angle, ageMs: 0 };
        for (const foe of foes) {
          const ahead = (foe.x - hero.x) * Math.cos(hero.angle) + (foe.y - hero.y) * Math.sin(hero.angle);
          const side = Math.abs((foe.x - hero.x) * Math.sin(hero.angle) - (foe.y - hero.y) * Math.cos(hero.angle));
          if (ahead > -30 && ahead < reach + foe.size && side < 15 + foe.size) hurt(foe, 22, 0.2);
        }
      }
      break;
  }
  return step;
};

// --- whether this pilot already knows ---
const LEARNED = "orbi_energy_swarm_pact_v1";
export const knowsPact = (): boolean => { try { return localStorage.getItem(LEARNED) === "1"; } catch { return true; } };
export const learnPact = (): void => { try { localStorage.setItem(LEARNED, "1"); } catch { /* it will be told again */ } };
