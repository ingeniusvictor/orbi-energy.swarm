/**
 * ES-26C — LA DEUDA.
 *
 * Once in a run, an elite that was about to fall asks for a truce. Staying in
 * its circle forgives it; a Dash through it ends it. Whoever is forgiven leaves
 * somebody of its own in need of help one sector later, in plain sight, and
 * what the pilot does then decides how it comes back: as a friend or to collect.
 * Nothing here is luck, and it is always back before five sectors.
 *
 * Simulation only: no DOM and no Math.random.
 */
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import type { EnemyType } from "./types";

type Bilingual = Readonly<Record<"es" | "en", string>>;
interface Point { x: number; y: number }
export type DebtPhase = "NONE" | "PLEA" | "OWED" | "KIN" | "KEPT" | "BROKEN" | "ALLY" | "TRAITOR" | "SETTLED";
export interface Debt {
  phase: DebtPhase;
  type: EnemyType | null;
  color: string;
  size: number;
  /** Sector of the last thing that happened. */
  sector: number;
  /** Sector in which it was forgiven. */
  since: number;
  ageMs: number;
  /** How long the pilot has kept its word, in the circle. */
  calmMs: number;
  x: number;
  y: number;
  clockMs: number;
  outcome: "PAID" | "BETRAYED" | "SPARED" | "FINISHED" | "FLED" | null;
}
export const createDebt = (): Debt => ({ phase: "NONE", type: null, color: "#ffffff", size: 16, sector: 0, since: 0, ageMs: 0, calmMs: 0, x: 0, y: 0, clockMs: 0, outcome: null });

export const PLEA_MS = 9_000;
export const PLEA_REACH = 82;
export const FORGIVE_MS = 1_300;
export const KIN_MS = 17_000;
export const KIN_REACH = 58;
export const KIN_FREE_MS = 1_000;
export const KIN_DISTANCE = 330;
export const ALLY_MS = 38_000;
/** What happens in a sector waits until the fight has begun. */
export const DEBT_WAIT_MS = 6_500;
export const DEBT_NOTICE_MS = 5_600;
export const RETURN_WITHIN = 5;

export type DebtEvent = "FORGIVEN" | "FLED" | "KIN" | "SAVED" | "LOST" | "ALLY" | "TRAITOR" | "FAREWELL";
/** Is there room in this run for the whole story? It needs the sector it happens in and two more. */
export const mayPlead = (debt: Debt, sector: number, lastSector: number): boolean =>
  debt.phase === "NONE" && sector >= 2 && sector + 2 <= lastSector;

export const plead = (debt: Debt, foe: Point & { type: EnemyType; color: string; size: number }, sector: number): void => {
  Object.assign(debt, { phase: "PLEA", type: foe.type, color: foe.color, size: foe.size, sector, since: sector, ageMs: 0, calmMs: 0, x: foe.x, y: foe.y, clockMs: 0, outcome: null } satisfies Partial<Debt>);
};
/** The pilot chose to end it: no debt, and nothing more is asked in this run. */
export const finishDebt = (debt: Debt): void => { debt.phase = "SETTLED"; debt.outcome = "FINISHED"; };

export interface DebtFoe extends Point { id: string; size: number; maxHealth: number; isDead: boolean; isBoss: boolean }
export interface DebtInput<F extends DebtFoe> {
  deltaMs: number;
  sector: number;
  /** How long the fight of this sector has been going; 0 when there is none. */
  fightMs: number;
  boss: boolean;
  pilot: Point;
  foes: readonly F[];
}
export interface DebtStep<F> { event: DebtEvent | null; impact: { foe: F; damage: number } | null }

/** A place in sight of the pilot and never against the edge: straight ahead towards the middle of the arena. */
export const kinPlace = (pilot: Point, width = WORLD_WIDTH, height = WORLD_HEIGHT): Point => {
  const dx = width / 2 - pilot.x, dy = height / 2 - pilot.y, far = Math.hypot(dx, dy);
  const angle = far > 40 ? Math.atan2(dy, dx) : -Math.PI / 2, reach = Math.min(KIN_DISTANCE, height * 0.34);
  return { x: Math.max(70, Math.min(width - 70, pilot.x + Math.cos(angle) * reach)), y: Math.max(70, Math.min(height - 70, pilot.y + Math.sin(angle) * reach)) };
};

export const stepDebt = <F extends DebtFoe>(debt: Debt, input: DebtInput<F>): DebtStep<F> => {
  const step: DebtStep<F> = { event: null, impact: null }, { deltaMs, sector, fightMs, pilot } = input;
  const near = (reach: number) => Math.hypot(pilot.x - debt.x, pilot.y - debt.y) < reach;
  const turn = (phase: DebtPhase, event: DebtEvent) => {
    Object.assign(debt, { phase, sector, ageMs: 0, calmMs: 0, clockMs: 0 } satisfies Partial<Debt>);
    step.event = event;
  };
  if (debt.phase === "NONE" || debt.phase === "SETTLED") return step;
  debt.ageMs += deltaMs;
  switch (debt.phase) {
    case "PLEA":
      debt.calmMs = near(PLEA_REACH) ? debt.calmMs + deltaMs : Math.max(0, debt.calmMs - deltaMs * 0.5);
      if (debt.calmMs >= FORGIVE_MS) { turn("OWED", "FORGIVEN"); debt.outcome = "SPARED"; }
      else if (debt.ageMs >= PLEA_MS) { turn("SETTLED", "FLED"); debt.outcome = "FLED"; }
      break;
    case "OWED":
      if (sector > debt.sector && fightMs >= DEBT_WAIT_MS && !input.boss) {
        turn("KIN", "KIN");
        Object.assign(debt, kinPlace(pilot));
      }
      break;
    case "KIN":
      debt.calmMs = near(KIN_REACH) ? debt.calmMs + deltaMs : 0;
      if (debt.calmMs >= KIN_FREE_MS) turn("KEPT", "SAVED");
      // Only the rift has a clock: winning the sector quickly never closes it early.
      else if (debt.ageMs >= KIN_MS) turn("BROKEN", "LOST");
      break;
    case "KEPT":
    case "BROKEN":
      if (sector <= debt.sector || fightMs < DEBT_WAIT_MS) break;
      if (debt.phase === "KEPT") {
        turn("ALLY", "ALLY");
        debt.outcome = "PAID";
        debt.x = pilot.x;
        debt.y = Math.max(30, pilot.y - 210);
      } else { turn("TRAITOR", "TRAITOR"); debt.outcome = "BETRAYED"; }
      break;
    case "ALLY": {
      if (debt.ageMs >= ALLY_MS || fightMs <= 0) { turn("SETTLED", "FAREWELL"); break; }
      debt.clockMs -= deltaMs;
      const foes = input.foes.filter(({ isDead }) => !isDead), frames = deltaMs / (1_000 / 60);
      // It guards ENERGY: whoever comes close is its business, and it never flies out of sight.
      const aim = foes.filter((foe) => Math.hypot(foe.x - pilot.x, foe.y - pilot.y) < 260).reduce<F | null>((best, foe) => !best || Math.hypot(foe.x - pilot.x, foe.y - pilot.y) < Math.hypot(best.x - pilot.x, best.y - pilot.y) ? foe : best, null);
      const goal = aim ?? { x: pilot.x + 60, y: pilot.y - 40, size: 0 }, far = Math.hypot(goal.x - debt.x, goal.y - debt.y);
      const keep = aim ? aim.size + 34 : 0, move = Math.min(Math.max(0, far - keep), 5.4 * frames);
      if (far > 0.01) { debt.x += (goal.x - debt.x) / far * move; debt.y += (goal.y - debt.y) / far * move; }
      if (aim && far < keep + 46 && debt.clockMs <= 0) {
        debt.clockMs = 720;
        step.impact = { foe: aim, damage: 20 + (aim.isBoss ? 8 : Math.min(70, aim.maxHealth * 0.22)) };
      }
      break;
    }
    case "TRAITOR": break;
  }
  return step;
};

/** The ally is gone, or the traitor fell: the account is closed. */
export const settleDebt = (debt: Debt): void => { debt.phase = "SETTLED"; };

const both = (es: string, en: string): Bilingual => ({ es, en });
export const DEBT_WORDS: Readonly<Record<"PLEA" | DebtEvent, { title: Bilingual; text: Bilingual }>> = {
  PLEA: { title: both("Una élite pide tregua", "An elite asks for a truce"), text: both("Quédate en su círculo y la perdonas. Un Dash la remata", "Stay in its circle to forgive it. A Dash finishes it") },
  FORGIVEN: { title: both("Te debe una", "It owes you one"), text: both("Antes de cinco sectores volverás a verla", "You will see it again before five sectors") },
  FLED: { title: both("Se fue sin decir nada", "It left without a word"), text: both("Nadie le debe nada a nadie", "Nobody owes anybody anything") },
  KIN: { title: both("Su cría quedó atrapada", "Its young one is trapped"), text: both("Llega antes de que la grieta se cierre", "Get there before the rift closes") },
  SAVED: { title: both("La sacaste de la grieta", "You got it out of the rift"), text: both("Alguien lo vio, y no lo va a olvidar", "Somebody saw it, and will not forget") },
  LOST: { title: both("La grieta se cerró", "The rift closed"), text: both("Alguien lo vio, y no lo va a olvidar", "Somebody saw it, and will not forget") },
  ALLY: { title: both("Vino a pagar su deuda", "It came to pay its debt"), text: both("Salvaste a su cría: hoy pelea a tu lado", "You saved its young one: today it fights beside you") },
  TRAITOR: { title: both("Vino a cobrar", "It came to collect"), text: both("Dejaste a su cría en la grieta", "You left its young one in the rift") },
  FAREWELL: { title: both("Deuda pagada", "Debt paid"), text: both("Se va en paz, y te deja sus cristales", "It leaves in peace, and leaves you its crystals") },
};
