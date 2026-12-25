/**
 * ES-18C — CONTRATO DE JEFE.
 *
 * Before the duel the pilot may strike one attack out of the fight. In return
 * another one hits harder and shows up more, and winning pays more. Bosses that
 * choose freely simply never draw the vetoed attack; bosses with one attack per
 * phase use the reinforced one where the vetoed one would have been.
 */
import type { BossChassisId } from "./types";

type Bilingual = Readonly<Record<"es" | "en", string>>;
export type AttackGlyph =
  | "BEAM" | "WELL" | "SHARDS" | "SWEEP" | "PULSE" | "LANES" | "CHARGE"
  | "TRIPLE" | "RINGS" | "PISTONS" | "GEARS" | "CURRENTS" | "VENTS" | "GATES" | "COLLAPSE";
export interface ContractAttack {
  /** The same id the engine uses to hurt ENERGY with it. */
  id: string;
  glyph: AttackGlyph;
  name: Bilingual;
}

const attack = (id: string, glyph: AttackGlyph, es: string, en: string): ContractAttack =>
  ({ id, glyph, name: { es, en } });

export const SHARED_ATTACKS: readonly ContractAttack[] = [
  attack("devourer_beam", "BEAM", "Rayo devorador", "Devourer Beam"),
  attack("gravity_well", "WELL", "Pozo de gravedad", "Gravity Well"),
  attack("orbital_shards", "SHARDS", "Esquirlas orbitales", "Orbital Shards"),
  attack("blackout_sweep", "SWEEP", "Barrido de apagón", "Blackout Sweep"),
  attack("singularity_pulse", "PULSE", "Pulso singular", "Singularity Pulse"),
  attack("rotating_eclipse_lanes", "LANES", "Carriles de eclipse", "Eclipse Lanes"),
  attack("devourer_charge", "CHARGE", "Embestida", "Devourer Charge"),
];

type BossPhase = 1 | 2 | 3;
/** World bosses: one attack per phase, in order. */
export const PHASED_ATTACKS: Partial<Record<BossChassisId, readonly [ContractAttack, ContractAttack, ContractAttack]>> = {
  ASTERIA_ARCHON: [
    attack("archon_rail_sweep", "BEAM", "Barrido telescópico", "Telescopic Sweep"),
    attack("archon_tri_beacon", "TRIPLE", "Tres balizas", "Three Beacons"),
    attack("archon_ring_overload", "RINGS", "Sobrecarga de anillos", "Ring Overload"),
  ],
  FERRUM_OMEGA: [
    attack("omega_piston_arms", "PISTONS", "Brazos de pistón", "Piston Arms"),
    attack("omega_gear_assembly", "GEARS", "Línea de engranajes", "Gear Assembly"),
    attack("omega_conveyor_sweep", "CURRENTS", "Corrientes del reactor", "Reactor Currents"),
  ],
  PYRA_SOLFERNAX: [
    attack("solfernax_molten_vents", "VENTS", "Respiraderos fundidos", "Molten Vents"),
    attack("solfernax_thermal_gates", "GATES", "Compuertas térmicas", "Thermal Gates"),
    attack("solfernax_controlled_collapse", "COLLAPSE", "Colapso de la caldera", "Caldera Collapse"),
  ],
};

/** The name of any attack, from its id. */
export const nameOfAttack = (id: string, language: "es" | "en"): string =>
  [...SHARED_ATTACKS, ...Object.values(PHASED_ATTACKS).flat()].find((item) => item?.id === id)?.name[language] ?? id;

export interface ContractClause { veto: ContractAttack; boost: ContractAttack }
export interface BossContract { chassis: BossChassisId; veto: string; boost: string }

export const CONTRACT_DAMAGE = 1.35;
export const CONTRACT_WEIGHT = 2;
export const CONTRACT_CREDITS = 80;
export const CONTRACT_SCORE = 4_000;

/** Three clauses to pick from: always different vetoes, never one that cancels itself. */
export const offerClauses = (chassis: BossChassisId, seed: number): ContractClause[] => {
  const phased = PHASED_ATTACKS[chassis];
  if (phased) return phased.map((veto, index) => ({ veto, boost: phased[(index + 1) % 3] }));
  const order = [...SHARED_ATTACKS];
  let roll = (Math.abs(Math.trunc(seed)) % 2_147_483_646) + 1;
  for (let index = order.length - 1; index > 0; index -= 1) {
    roll = roll * 48_271 % 2_147_483_647;
    const other = roll % (index + 1);
    [order[index], order[other]] = [order[other], order[index]];
  }
  return [0, 1, 2].map((index) => ({ veto: order[index], boost: order[index + 3] }));
};

export const isVetoed = (contract: BossContract | null, attackId: string): boolean =>
  contract?.veto === attackId;

/** What the reinforced attack costs when it lands. */
export const contractDamage = (contract: BossContract | null, attackId: string): number =>
  contract?.boost === attackId ? CONTRACT_DAMAGE : 1;

/** Which phase pattern a world boss uses at this point of its health. */
export const contractPattern = <P extends BossPhase>(
  contract: BossContract | null, chassis: BossChassisId, phase: P,
): BossPhase => {
  const phased = PHASED_ATTACKS[chassis];
  if (!contract || contract.chassis !== chassis || !phased || phased[phase - 1].id !== contract.veto) return phase;
  return (phased.findIndex(({ id }) => id === contract.boost) + 1) as BossPhase;
};

interface Weighted { id: string; minimumPhase: number }
/**
 * Weighted choice among the attacks of this phase. Avoids the last two and,
 * when a veto leaves too few for that, only the last one: a boss never stalls.
 * The reinforced attack opens the duel and does not wait for its phase, so the
 * price of the pact is paid even in a short fight.
 */
export const chooseBossAttack = <A extends Weighted>(
  attacks: readonly A[], phase: number, recent: readonly string[],
  contract: BossContract | null, weightOf: (attack: A) => number, roll: number,
): A | undefined => {
  const allowed = attacks.filter((item) =>
    (item.minimumPhase <= phase || item.id === contract?.boost) && !isVetoed(contract, item.id));
  const opening = recent.length === 0 && allowed.find(({ id }) => id === contract?.boost);
  if (opening) return opening;
  const fresh = [recent, recent.slice(-1), []]
    .map((avoid) => allowed.filter(({ id }) => !avoid.includes(id))).find((list) => list.length > 0) ?? [];
  const weight = (item: A) => weightOf(item) * (contract?.boost === item.id ? CONTRACT_WEIGHT : 1);
  let left = roll * fresh.reduce((sum, item) => sum + weight(item), 0);
  for (const item of fresh) {
    left -= weight(item);
    if (left <= 0) return item;
  }
  return fresh[0];
};
