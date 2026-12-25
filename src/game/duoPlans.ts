/**
 * ES-22A — PLANES DE DOS.
 *
 * Two enemies agree on something in plain sight. One holds the plan, the other
 * carries it out, and a thread joins them. Hurt the holder, or run it over with
 * the Dash, and the plan falls apart at once with both of them dazed.
 *
 * Only one plan at a time, so it can be read. While it lasts this module moves
 * the two of them; the engine keeps the health, the contact, the shots and the
 * damage it always had. No DOM and no Math.random.
 */
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import type { Omen } from "./omens";
import { EnemyType, type Enemy } from "./types";

type Bilingual = Readonly<Record<"es" | "en", string>>;
interface Point { x: number; y: number }

export type DuoPlanId = "AMBUSH" | "BULWARK" | "SLING" | "NET" | "OVERLOAD";
export const DUO_ORDER: readonly DuoPlanId[] = ["AMBUSH", "SLING", "BULWARK", "NET", "OVERLOAD"];
export const DUO_PLANS: Readonly<Record<DuoPlanId, { name: Bilingual; lastsMs: number; color: string }>> = {
  AMBUSH: { name: { es: "Emboscada", en: "Ambush" }, lastsMs: 3_600, color: "#fb7185" },
  SLING: { name: { es: "Honda", en: "Sling" }, lastsMs: 2_500, color: "#fdba74" },
  BULWARK: { name: { es: "Escudo vivo", en: "Living shield" }, lastsMs: 4_600, color: "#93c5fd" },
  NET: { name: { es: "Red", en: "Net" }, lastsMs: 4_300, color: "#e879f9" },
  OVERLOAD: { name: { es: "Sobrecarga", en: "Overload" }, lastsMs: 3_500, color: "#fde047" },
};

export const DUO_ANNOUNCE_MS = 1_000;
export const DUO_REST_MS = 8_000;
export const DUO_DAZE_MS = 1_400;
export const DUO_FIRST_SECTOR = 3;
/** Part of its strength the holder has to lose for the plan to fall. */
export const DUO_BREAK_SHARE = 0.4;
export const LANE_REACH = 470;
export const NET_HALF = 150;
const AMBUSH_LOCK = 2_350, AMBUSH_GO = 3_000, SLING_LOCK = 1_000, SLING_GO = 1_700, NET_LIVE = 1_150;

/** Those that fight simply enough to lend themselves to a plan. */
const WILLING: ReadonlySet<EnemyType> = new Set([
  EnemyType.CRAWLER, EnemyType.PARASITE, EnemyType.SPLITTER, EnemyType.DRONE, EnemyType.SWARM_REAVER,
  EnemyType.SKY_SPECTER, EnemyType.ION_SAIL, EnemyType.SHADE_GEAR, EnemyType.M9_WELDER,
  EnemyType.CINDERLING, EnemyType.EMBER_SKATER, EnemyType.SLAG_SPEAR,
]);
export const canPlan = (enemy: Enemy): boolean =>
  !enemy.isDead && !enemy.isBoss && WILLING.has(enemy.type) && !enemy.enemyFormation && !enemy.duoRole;

export interface DuoPlan {
  id: DuoPlanId;
  holder: Enemy;
  partner: Enemy;
  ageMs: number;
  /** Health of the holder when it started, with what the plan lent it. */
  strength: number;
  lent: [number, number];
  /** Aim taken once and never corrected: that is what makes it avoidable. */
  aim: { x: number; y: number; angle: number } | null;
  gone: number;
  spin: number;
  shots: number;
  bittenMs: number;
  /** The Dash went through the holder, even if it was thrown aside before anybody looked. */
  rammed?: boolean;
  /** For the net: where it starts, which way it sweeps. */
  sweep: { x: number; y: number; angle: number } | null;
}
export interface DuoState {
  plan: DuoPlan | null;
  dazed: { foe: Enemy; ms: number }[];
  restMs: number;
  given: number;
  broken: number;
  finished: number;
}
export const createDuo = (): DuoState => ({ plan: null, dazed: [], restMs: 3_000, given: 0, broken: 0, finished: 0 });

export interface DuoInput {
  deltaMs: number;
  /** A wave is being fought, it is late enough and nothing else asks for attention. */
  open: boolean;
  sector: number;
  pilot: Point & { dashing: boolean };
  enemies: readonly Enemy[];
  /** Nobody is taken in the middle of its own attack. */
  isBusy: (enemy: Enemy) => boolean;
}
export interface DuoStep {
  started: DuoPlan | null;
  brokenAt: (Point & { id: DuoPlanId }) | null;
  /** Shots that leave from the partner, by angle. */
  volleys: { foe: Enemy; angles: number[] }[];
  /** The wire of the net touched ENERGY. */
  bite: boolean;
  burst: Point | null;
}

const gapOf = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const inside = (point: Point): Point => ({
  x: Math.max(26, Math.min(WORLD_WIDTH - 26, point.x)), y: Math.max(26, Math.min(WORLD_HEIGHT - 26, point.y)),
});
const glide = (foe: Enemy, to: Point, pace: number) => {
  const goal = inside(to), gap = gapOf(foe, goal);
  if (gap < 0.5) return;
  const walked = Math.min(gap, pace);
  foe.x += (goal.x - foe.x) / gap * walked;
  foe.y += (goal.y - foe.y) / gap * walked;
};
const from = (point: Point, angle: number, reach: number): Point =>
  ({ x: point.x + Math.cos(angle) * reach, y: point.y + Math.sin(angle) * reach });

/** What a plan lends each of the two: enough to be a decision, never a wall. */
export const lentStrength = (enemy: Enemy, sector: number): number =>
  Math.round(Math.max(enemy.maxHealth * 0.9, 40 + Math.min(20, sector) * 22));

export const ramHolder = (state: DuoState, enemy: Enemy): void => { if (state.plan?.holder === enemy) state.plan.rammed = true; };

export const netEnds = (plan: DuoPlan): [Point, Point] => [plan.holder, plan.partner];
export const netIsLive = (plan: DuoPlan): boolean => plan.id === "NET" && plan.ageMs - DUO_ANNOUNCE_MS >= NET_LIVE;

const release = (state: DuoState, dazedMs: number) => {
  const { plan } = state;
  if (!plan) return;
  for (const [index, foe] of [plan.holder, plan.partner].entries()) {
    // The strength was only lent: it goes back with the plan.
    foe.maxHealth -= plan.lent[index];
    foe.health = Math.min(foe.health, foe.maxHealth);
    if (dazedMs > 0 && !foe.isDead) state.dazed.push({ foe, ms: dazedMs });
    else foe.duoRole = undefined;
  }
  state.plan = null;
  state.restMs = DUO_REST_MS;
};

const pick = (state: DuoState, input: DuoInput): DuoPlan | null => {
  const near = input.enemies.filter((enemy) => {
    const gap = gapOf(enemy, input.pilot);
    return canPlan(enemy) && !input.isBusy(enemy) && gap > 90 && gap < 520;
  }).sort((a, b) => gapOf(a, input.pilot) - gapOf(b, input.pilot));
  for (const one of near) {
    const other = near.find((enemy) => enemy !== one && gapOf(enemy, one) < 340);
    if (!other) continue;
    const [holder, partner] = one.maxHealth >= other.maxHealth ? [one, other] : [other, one];
    const lent = [holder, partner].map((foe) => lentStrength(foe, input.sector)) as [number, number];
    for (const [index, foe] of [holder, partner].entries()) {
      foe.maxHealth += lent[index];
      foe.health += lent[index];
    }
    holder.duoRole = "HOLDER";
    partner.duoRole = "PARTNER";
    return {
      id: DUO_ORDER[(state.given + input.sector) % DUO_ORDER.length], holder, partner, ageMs: 0, strength: holder.health, lent,
      aim: null, gone: 0, spin: Math.atan2(partner.y - holder.y, partner.x - holder.x), shots: 0, bittenMs: 0, sweep: null,
    };
  }
  return null;
};

export const stepDuo = (state: DuoState, input: DuoInput): DuoStep => {
  const step: DuoStep = { started: null, brokenAt: null, volleys: [], bite: false, burst: null };
  const { deltaMs, pilot } = input, frames = deltaMs / (1_000 / 60);
  state.dazed = state.dazed.filter((item) => {
    if ((item.ms -= deltaMs) > 0 && !item.foe.isDead) return true;
    item.foe.duoRole = undefined;
    return false;
  });
  if (!state.plan) {
    if (!input.open) return step;
    state.restMs -= deltaMs;
    if (state.restMs > 0) return step;
    state.plan = pick(state, input);
    if (!state.plan) { state.restMs = 500; return step; }
    state.given += 1;
    step.started = state.plan;
  }
  const { plan } = state, { holder, partner } = plan;
  const alive = (foe: Enemy) => !foe.isDead && input.enemies.includes(foe);
  if (!input.open || !alive(partner)) { release(state, 0); return step; }
  const rammed = plan.rammed || pilot.dashing && gapOf(holder, pilot) < holder.size + 34;
  if (!alive(holder) || rammed || holder.health <= plan.strength * (1 - DUO_BREAK_SHARE)) {
    step.brokenAt = { x: holder.x, y: holder.y, id: plan.id };
    state.broken += 1;
    release(state, DUO_DAZE_MS);
    return step;
  }
  plan.ageMs += deltaMs;
  const age = plan.ageMs - DUO_ANNOUNCE_MS;
  const pace = (foe: Enemy, speed: number) => speed * frames * ((foe.slowTimer ?? 0) > 0 ? 0.5 : 1);
  if (age < 0) return step;
  const outward = (foe: Point) => Math.atan2(foe.y - pilot.y, foe.x - pilot.x);
  /** Straight ahead, on the line that was announced. */
  const charge = (speed: number) => {
    const walked = Math.min(LANE_REACH - plan.gone, pace(partner, speed));
    if (walked <= 0 || !plan.aim) return;
    plan.gone += walked;
    Object.assign(partner, inside(from(partner, plan.aim.angle, walked)));
  };
  const lock = () => { plan.aim ??= { x: partner.x, y: partner.y, angle: Math.atan2(pilot.y - partner.y, pilot.x - partner.x) }; };
  switch (plan.id) {
    case "AMBUSH": {
      const side = outward(holder);
      glide(holder, from(pilot, side, 245), pace(holder, 3.3));
      if (age < AMBUSH_LOCK) {
        const now = outward(partner), turn = Math.atan2(Math.sin(side + Math.PI - now), Math.cos(side + Math.PI - now));
        glide(partner, from(pilot, now + Math.sign(turn) * Math.min(Math.abs(turn), 0.5), 210), pace(partner, 5));
      } else {
        lock();
        if (age >= AMBUSH_GO) charge(12.5);
      }
      break;
    }
    case "SLING": {
      glide(holder, from(pilot, outward(holder), 235), pace(holder, 1.6));
      if (age < SLING_GO) {
        plan.spin += (0.09 + 0.24 * age / SLING_GO) * frames;
        Object.assign(partner, inside(from(holder, plan.spin, 66)));
        // The line is drawn from the holder: that is where it will leave from.
        if (age >= SLING_LOCK) plan.aim ??= { x: holder.x, y: holder.y, angle: Math.atan2(pilot.y - holder.y, pilot.x - holder.x) };
      } else {
        if (plan.gone === 0 && plan.aim) Object.assign(partner, inside(plan.aim));
        charge(14);
      }
      break;
    }
    case "BULWARK": {
      glide(partner, from(pilot, outward(partner), 250), pace(partner, 2.2));
      glide(holder, from(partner, Math.atan2(pilot.y - partner.y, pilot.x - partner.x), 58), pace(holder, 5));
      if (age >= 900 + plan.shots * 1_150) {
        plan.shots += 1;
        const aim = Math.atan2(pilot.y - partner.y, pilot.x - partner.x);
        step.volleys.push({ foe: partner, angles: [aim - 0.24, aim, aim + 0.24] });
      }
      break;
    }
    case "NET": {
      if (!plan.sweep) {
        const middle = { x: (holder.x + partner.x) / 2, y: (holder.y + partner.y) / 2 };
        const angle = Math.atan2(pilot.y - middle.y, pilot.x - middle.x);
        plan.sweep = { ...from(pilot, angle, -230), angle };
      }
      const { sweep } = plan;
      const centre = from(sweep, sweep.angle, Math.max(0, age - NET_LIVE) * 0.158);
      const across = sweep.angle + Math.PI / 2;
      glide(holder, from(centre, across, NET_HALF), pace(holder, 7));
      glide(partner, from(centre, across, -NET_HALF), pace(partner, 7));
      plan.bittenMs -= deltaMs;
      if (age >= NET_LIVE && plan.bittenMs <= 0 && !pilot.dashing) {
        const dx = partner.x - holder.x, dy = partner.y - holder.y;
        const t = Math.max(0, Math.min(1, ((pilot.x - holder.x) * dx + (pilot.y - holder.y) * dy) / Math.max(1, dx * dx + dy * dy)));
        if (Math.hypot(pilot.x - holder.x - dx * t, pilot.y - holder.y - dy * t) < 22) { step.bite = true; plan.bittenMs = 1_100; }
      }
      break;
    }
    case "OVERLOAD": {
      glide(partner, from(pilot, outward(partner), 200), pace(partner, 1.9));
      glide(holder, from(partner, Math.atan2(holder.y - partner.y, holder.x - partner.x), 105), pace(holder, 3.4));
      if (age >= DUO_PLANS.OVERLOAD.lastsMs - 60 && plan.shots === 0) {
        plan.shots = 1;
        step.burst = { x: partner.x, y: partner.y };
        step.volleys.push({ foe: partner, angles: Array.from({ length: 12 }, (_, index) => index * Math.PI / 6) });
      }
    }
  }
  if (age >= DUO_PLANS[plan.id].lastsMs) { state.finished += 1; release(state, 0); }
  return step;
};

/** The danger of a plan, in the language every other attack already uses. */
export const projectDuoOmens = (state: DuoState): Omen[] => {
  const { plan } = state;
  if (!plan) return [];
  const age = plan.ageMs - DUO_ANNOUNCE_MS;
  const base = { angle: 0, reach: 0, half: 0, active: false, soft: false, sourceId: plan.partner.id };
  if (plan.aim) {
    const [lockedAt, goes] = plan.id === "SLING" ? [SLING_LOCK, SLING_GO] : [AMBUSH_LOCK, AMBUSH_GO];
    if (plan.gone >= LANE_REACH) return [];
    return [{ ...base, shape: "LANE", x: plan.aim.x, y: plan.aim.y, angle: plan.aim.angle, reach: LANE_REACH,
      half: plan.partner.size + 9, progress: Math.min(1, (age - lockedAt) / (goes - lockedAt)), active: age >= goes }];
  }
  if (plan.id === "NET" && age >= 0 && age < NET_LIVE) {
    const [a, b] = netEnds(plan);
    return [{ ...base, shape: "LANE", x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x), reach: gapOf(a, b), half: 16,
      progress: age / NET_LIVE }];
  }
  if (plan.id === "OVERLOAD" && age > 1_600) {
    return [{ ...base, shape: "SPOT", x: plan.partner.x, y: plan.partner.y, reach: 86,
      progress: Math.min(1, (age - 1_600) / (DUO_PLANS.OVERLOAD.lastsMs - 1_660)) }];
  }
  return [];
};

const SEEN_KEY = "orbi_energy_swarm_duo_v1";
export const knowsDuo = (): boolean => { try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return true; } };
export const learnDuo = (): void => { try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* it will be told again */ } };
