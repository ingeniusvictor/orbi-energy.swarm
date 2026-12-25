/**
 * ES-21C — CUMBRE DE JEFES.
 *
 * Six bosses, one after another: the three of the worlds in an order that
 * changes every time, the two that belong to no world between them, and the
 * Devourer at the top. Each one that falls leaves its attacks behind; the pilot
 * takes one, and ENERGY fires it by itself, but only in the duel that follows.
 * Then it goes out. The two of ES-27 have none to give: the mirror returns what
 * was left behind before, and the orchestra what it stole on the way.
 *
 * It owns no boss, no wave and no damage: the engine spawns the same bosses of
 * the Campaign and resolves every hit. This module says who comes next, what was
 * borrowed and what it does right now.
 */
import { PHASED_ATTACKS, type ContractAttack } from "./bossContract";
import { bossOfWorld } from "./infiniteWorldDirector";
import type { BossChassisId } from "./types";
import { ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID, type PlayableWorld } from "./ferrumWorld";

type Bilingual = Readonly<Record<"es" | "en", string>>;
interface Point { x: number; y: number }

export interface SummitDuel { boss: BossChassisId; world: PlayableWorld | null }
export type SummitOutcome = "CLIMBING" | "TOP" | "FALLEN";
export interface SummitState {
  readonly seed: number;
  readonly duels: readonly SummitDuel[];
  /** The duel being fought or about to be: 0 to 5. */
  duel: number;
  /** Bosses beaten so far. */
  beaten: number;
  loan: LoanState | null;
  /** What the last boss left, while the pilot decides. */
  offers: readonly ContractAttack[];
  /** Attacks that were offered and never taken. */
  left: readonly ContractAttack[];
  outcome: SummitOutcome;
  paid: number;
}

/** Each boss stronger than the one before; the pilot grows between duels too. */
export const SUMMIT_HEALTH: readonly number[] = [0.5, 0.62, 0.74, 0.86, 1, 1.2];
export const SUMMIT_CREDITS: readonly number[] = [40, 50, 60, 75, 90, 160];
export const SUMMIT_DUELS = SUMMIT_HEALTH.length;

/** ES-27: who waits between one world and the next. */
const BETWEEN: readonly BossChassisId[] = ["REVERSE", "CACOPHONY"];

export const createSummit = (seed: number): SummitState => {
  const worlds: PlayableWorld[] = [ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID];
  let roll = (Math.abs(Math.trunc(seed)) % 2_147_483_646) + 1;
  for (let index = worlds.length - 1; index > 0; index -= 1) {
    roll = roll * 48_271 % 2_147_483_647;
    const other = roll % (index + 1);
    [worlds[index], worlds[other]] = [worlds[other], worlds[index]];
  }
  return {
    seed,
    duels: [...worlds.flatMap((world, index): SummitDuel[] => [{ boss: bossOfWorld(world), world }, ...(BETWEEN[index] ? [{ boss: BETWEEN[index], world: null }] : [])]),
      { boss: "DEVOURER", world: null }],
    duel: 0, beaten: 0, loan: null, offers: [], left: [], outcome: "CLIMBING", paid: 0,
  };
};

export const choosesLoan = (state: SummitState | null): boolean => (state?.offers.length ?? 0) > 0;

/** A boss fell: its reward, and what it leaves. The attack borrowed before goes out. */
export const beatSummitBoss = (state: SummitState): number => {
  if (state.outcome !== "CLIMBING" || choosesLoan(state)) return 0;
  const credits = SUMMIT_CREDITS[state.duel];
  const { boss } = state.duels[state.duel], next = state.duels[state.duel + 1];
  // Whoever has no attacks of its own gives back what was left on the way, and a taste of who comes next.
  state.offers = PHASED_ATTACKS[boss] ?? [...state.left.slice(-3), ...(next && PHASED_ATTACKS[next.boss] || [])].slice(0, 3);
  state.beaten += 1;
  state.loan = null;
  state.paid += credits;
  if (state.beaten >= state.duels.length) { state.outcome = "TOP"; state.offers = []; }
  return credits;
};

/** Takes one attack and climbs to the next duel. */
export const borrowAttack = (state: SummitState, index: number): ContractAttack | null => {
  const taken = state.offers[index];
  if (!taken || state.outcome !== "CLIMBING") return null;
  state.left = [...state.left, ...state.offers].filter(({ id }, index, all) => id !== taken.id && all.findIndex((one) => one.id === id) === index);
  state.offers = [];
  state.duel += 1;
  state.loan = createLoan(taken.id);
  return taken;
};

// --- WHAT EACH BORROWED ATTACK DOES ---
export interface LoanSpec { color: string; does: Bilingual; everyMs: number; lastsMs: number }
export const LOANS: Readonly<Record<string, LoanSpec>> = {
  archon_rail_sweep: { color: "#fde047", everyMs: 6_500, lastsMs: 900, does: {
    es: "Un rayo sale de ENERGY y barre todo lo que tengas delante.", en: "A beam leaves ENERGY and sweeps everything ahead of you." } },
  archon_tri_beacon: { color: "#fef08a", everyMs: 6_000, lastsMs: 1_250, does: {
    es: "Tres estrellas caen sobre el jefe, una tras otra.", en: "Three stars fall on the boss, one after another." } },
  archon_ring_overload: { color: "#a5b4fc", everyMs: 6_800, lastsMs: 760, does: {
    es: "Un anillo se abre desde ENERGY y borra los disparos que toca.", en: "A ring opens from ENERGY and erases the shots it touches." } },
  omega_piston_arms: { color: "#fdba74", everyMs: 6_600, lastsMs: 1_000, does: {
    es: "Dos meteoritos aplastan al jefe por los lados.", en: "Two meteors crush the boss from both sides." } },
  omega_gear_assembly: { color: "#fb923c", everyMs: 8_500, lastsMs: 4_200, does: {
    es: "Tres rocas giran a tu lado: paran disparos y muelen a quien se acerque.", en: "Three rocks circle you: they stop shots and grind whoever comes close." } },
  omega_conveyor_sweep: { color: "#7dd3fc", everyMs: 7_800, lastsMs: 2_400, does: {
    es: "Una corriente de plasma va de ti al jefe y le devuelve sus disparos.", en: "A plasma current runs from you to the boss and sends its shots back." } },
  solfernax_molten_vents: { color: "#ff7a1f", everyMs: 6_800, lastsMs: 2_100, does: {
    es: "El espacio se abre bajo el jefe y arde tres veces.", en: "Space opens under the boss and burns three times." } },
  solfernax_thermal_gates: { color: "#f87171", everyMs: 7_800, lastsMs: 3_200, does: {
    es: "Un muro de fuego entre tú y el jefe quema sus disparos.", en: "A wall of fire between you and the boss burns its shots." } },
  solfernax_controlled_collapse: { color: "#f472b6", everyMs: 9_000, lastsMs: 1_700, does: {
    es: "Marca al jefe. Al cerrarse, el golpe más fuerte de todos.", en: "It marks the boss. When it closes, the hardest hit of them all." } },
};

export interface LoanState {
  readonly id: string;
  /** Milliseconds until it fires again; it opens the duel almost ready. */
  waitMs: number;
  /** Below zero there is nothing in space. */
  ageMs: number;
  fired: number;
  /** Where it was cast, and where the boss was. */
  from: Point;
  to: Point;
  angle: number;
  /** Beats already resolved, and who was already hit by this cast. */
  beat: number;
  hit: Set<string>;
}
export const createLoan = (id: string): LoanState => ({
  id, waitMs: 2_200, ageMs: -1, fired: 0, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, angle: 0, beat: 0, hit: new Set(),
});

export interface LoanFoe extends Point { id: string; size: number; maxHealth: number; isDead?: boolean; isBoss?: boolean }
export interface LoanShot extends Point { vx: number; vy: number; fromPlayer: boolean; life: number; size: number }
export interface LoanInput<F extends LoanFoe, S extends LoanShot> {
  deltaMs: number;
  pilot: Point;
  boss: F | null;
  foes: readonly F[];
  shots: readonly S[];
}
export interface LoanStep<F, S> {
  cast: boolean;
  /** Share of the maximum health of a boss; a small foe takes six times that. */
  impacts: { foe: F; share: number }[];
  bursts: (Point & { radius: number })[];
  erased: S[];
  turned: S[];
}

export const BEAM_REACH = 900;
export const BEAM_SWEEP = 0.62;
export const RING_REACH = 330;
export const ROCK_ORBIT = 86;
export const COLLAPSE_REACH = 170;
export const STAR_BEATS = [350, 700, 1_050] as const;
export const VENT_BEATS = [600, 1_200, 1_800] as const;
export const CRUSH_BEATS = [420, 760] as const;
export const COLLAPSE_BEAT = 1_250;
const GRIND_MS = 300;

/** The angle of the sweeping beam at this moment. */
export const beamAngle = (loan: LoanState): number =>
  loan.angle + (Math.min(1, loan.ageMs / LOANS.archon_rail_sweep.lastsMs) - 0.5) * BEAM_SWEEP;
/** Where the wall of fire stands: halfway, across the line between both. */
export const gateCentre = (loan: LoanState): Point =>
  ({ x: loan.from.x + Math.cos(loan.angle) * 130, y: loan.from.y + Math.sin(loan.angle) * 130 });
export const GATE_HALF = 150;

const alongAcross = (from: Point, angle: number, point: Point) => {
  const dx = point.x - from.x, dy = point.y - from.y;
  return { along: dx * Math.cos(angle) + dy * Math.sin(angle), across: -dx * Math.sin(angle) + dy * Math.cos(angle) };
};

export const stepLoan = <F extends LoanFoe, S extends LoanShot>(
  loan: LoanState, input: LoanInput<F, S>,
): LoanStep<F, S> => {
  const step: LoanStep<F, S> = { cast: false, impacts: [], bursts: [], erased: [], turned: [] };
  const spec = LOANS[loan.id], { pilot, boss, deltaMs } = input;
  if (!spec) return step;
  if (loan.ageMs < 0) {
    if (!boss) return step;
    loan.waitMs -= deltaMs;
    if (loan.waitMs > 0) return step;
    loan.ageMs = 0;
    loan.beat = 0;
    loan.hit.clear();
    loan.fired += 1;
    loan.from = { x: pilot.x, y: pilot.y };
    loan.to = { x: boss.x, y: boss.y };
    loan.angle = Math.atan2(boss.y - pilot.y, boss.x - pilot.x);
    loan.waitMs = spec.everyMs;
    step.cast = true;
  }
  loan.ageMs += deltaMs;
  const age = loan.ageMs, foes = input.foes.filter(({ isDead }) => !isDead);
  const enemyShots = input.shots.filter(({ fromPlayer, life, vx, vy }) => !fromPlayer && life > 0 && Math.hypot(vx, vy) >= 0.6);
  const once = (foe: F, share: number) => {
    if (loan.hit.has(foe.id)) return;
    loan.hit.add(foe.id);
    step.impacts.push({ foe, share });
  };
  /** Every beat that passed since the last step, once each. */
  const beats = (times: readonly number[], act: (index: number) => void) => {
    while (loan.beat < times.length && age >= times[loan.beat]) { act(loan.beat); loan.beat += 1; }
  };
  /** Continuous damage, in even bites. */
  const grind = (share: number, touches: (foe: F) => boolean) => {
    while (loan.beat < Math.floor(Math.min(age, spec.lastsMs) / GRIND_MS)) {
      for (const foe of foes) if (touches(foe)) step.impacts.push({ foe, share });
      loan.beat += 1;
    }
  };
  switch (loan.id) {
    case "archon_rail_sweep": {
      loan.from = { x: pilot.x, y: pilot.y };
      const angle = beamAngle(loan);
      for (const foe of foes) {
        const { along, across } = alongAcross(pilot, angle, foe);
        if (along > 0 && along < BEAM_REACH && Math.abs(across) < foe.size + 26) once(foe, 0.05);
      }
      break;
    }
    case "archon_tri_beacon":
      if (boss) loan.to = { x: boss.x, y: boss.y };
      beats(STAR_BEATS, () => {
        step.bursts.push({ ...loan.to, radius: 90 });
        for (const foe of foes) if (Math.hypot(foe.x - loan.to.x, foe.y - loan.to.y) < 90 + foe.size) step.impacts.push({ foe, share: 0.018 });
      });
      break;
    case "archon_ring_overload": {
      loan.from = { x: pilot.x, y: pilot.y };
      const reach = RING_REACH * Math.min(1, age / spec.lastsMs);
      for (const foe of foes) if (Math.hypot(foe.x - pilot.x, foe.y - pilot.y) < reach + foe.size) once(foe, 0.036);
      for (const shot of enemyShots) if (Math.hypot(shot.x - pilot.x, shot.y - pilot.y) < reach) step.erased.push(shot);
      break;
    }
    case "omega_piston_arms":
      if (boss) loan.to = { x: boss.x, y: boss.y };
      beats(CRUSH_BEATS, () => {
        step.bursts.push({ ...loan.to, radius: 110 });
        for (const foe of foes) if (Math.hypot(foe.x - loan.to.x, foe.y - loan.to.y) < 110 + foe.size) step.impacts.push({ foe, share: 0.028 });
      });
      break;
    case "omega_gear_assembly":
      loan.from = { x: pilot.x, y: pilot.y };
      grind(0.0075, (foe) => Math.hypot(foe.x - pilot.x, foe.y - pilot.y) < ROCK_ORBIT + 34 + foe.size);
      for (const shot of enemyShots) {
        const gap = Math.hypot(shot.x - pilot.x, shot.y - pilot.y);
        if (gap > ROCK_ORBIT - 26 && gap < ROCK_ORBIT + 26) step.erased.push(shot);
      }
      break;
    case "omega_conveyor_sweep":
      loan.from = { x: pilot.x, y: pilot.y };
      if (boss) loan.angle = Math.atan2(boss.y - pilot.y, boss.x - pilot.x);
      grind(0.0065, (foe) => {
        const { along, across } = alongAcross(pilot, loan.angle, foe);
        return along > 0 && Math.abs(across) < 46 + foe.size;
      });
      for (const shot of enemyShots) {
        const { along, across } = alongAcross(pilot, loan.angle, shot);
        if (along > 10 && Math.abs(across) < 58) step.turned.push(shot);
      }
      break;
    case "solfernax_molten_vents":
      beats(VENT_BEATS, () => {
        step.bursts.push({ ...loan.to, radius: 120 });
        for (const foe of foes) if (Math.hypot(foe.x - loan.to.x, foe.y - loan.to.y) < 120 + foe.size) step.impacts.push({ foe, share: 0.025 });
      });
      break;
    case "solfernax_thermal_gates": {
      const centre = gateCentre(loan);
      const inside = (point: Point, half: number) => {
        const { along, across } = alongAcross(centre, loan.angle, point);
        return Math.abs(along) < half && Math.abs(across) < GATE_HALF;
      };
      grind(0.0075, (foe) => inside(foe, 60 + foe.size));
      for (const shot of enemyShots) if (inside(shot, 24)) step.erased.push(shot);
      break;
    }
    case "solfernax_controlled_collapse":
      beats([COLLAPSE_BEAT], () => {
        step.bursts.push({ ...loan.to, radius: COLLAPSE_REACH });
        for (const foe of foes) if (Math.hypot(foe.x - loan.to.x, foe.y - loan.to.y) < COLLAPSE_REACH + foe.size) step.impacts.push({ foe, share: 0.085 });
      });
      break;
  }
  if (age >= spec.lastsMs) loan.ageMs = -1;
  return step;
};

/** What an impact costs: a share for a boss, much more for the small ones. */
export const loanDamage = (foe: LoanFoe, share: number): number =>
  foe.maxHealth * (foe.isBoss ? share : Math.min(1, share * 14));

// --- THE RECORD ---
const KEY = "orbi_energy_swarm_summit_v1";
export interface SummitRecord { best: number; wins: number; bestMs: number }
export const loadSummitRecord = (): SummitRecord => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<SummitRecord> | null;
    const whole = (value: unknown, most: number) =>
      typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(most, Math.trunc(value))) : 0;
    // ES-27: a time made against four bosses is not a time against six.
    const same = (raw as { duels?: number } | null)?.duels === SUMMIT_DUELS;
    return { best: whole(raw?.best, SUMMIT_DUELS), wins: whole(raw?.wins, 999_999), bestMs: same ? whole(raw?.bestMs, 86_400_000) : 0 };
  } catch { return { best: 0, wins: 0, bestMs: 0 }; }
};
export const saveSummitRun = (state: SummitState, ms: number): SummitRecord => {
  const old = loadSummitRecord(), top = state.outcome === "TOP";
  const record: SummitRecord = {
    best: Math.max(old.best, state.beaten), wins: old.wins + (top ? 1 : 0),
    bestMs: top ? old.bestMs > 0 ? Math.min(old.bestMs, Math.round(ms)) : Math.round(ms) : old.bestMs,
  };
  try { localStorage.setItem(KEY, JSON.stringify({ ...record, duels: SUMMIT_DUELS })); } catch { /* the climb was worth it anyway */ }
  return record;
};
