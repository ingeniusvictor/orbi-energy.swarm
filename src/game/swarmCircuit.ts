/**
 * ES-21B — EL ENJAMBRE ES UN CIRCUITO.
 *
 * Two neighbours whose energies react are wired: light runs between them and,
 * once the wire is full, the next shot of either one leaves carrying both. The
 * formation decides who stands next to whom, so changing it in the middle of a
 * fight rewires the machine.
 *
 * It only says which reaction a shot already brings. Damage, areas, limits and
 * boss rules are those of energyReactions.ts, untouched.
 */
import { findEnergyReaction, type EnergyReaction } from "./energyReactions";
import { calculateSwarmOffset } from "./formations";
import { FormationType, type OrbiEnergyId } from "./types";

export const MAX_WIRES = 4;
/** An ORBI has two sides: one wire for each. */
export const WIRES_PER_ORBI = 2;
export const WIRE_CHARGE_MS = 4_200;
export const WIRE_GROW_MS = 260;
/** Sent away or scattered past this, the two ends stop touching and the wire waits. */
export const WIRE_SLACK = 130;

export interface WirePlan {
  from: number;
  to: number;
  reaction: EnergyReaction;
  /** How far apart the two seats are in the drawing of the formation. */
  length: number;
}

/**
 * Who touches whom. Every formation has contacts of its own, and together they
 * draw its shape: the ring closes neighbour with neighbour, the star skips one,
 * the halo is crossed by triangles, the X runs along its arms, the spiral jumps
 * from turn to turn and the concentric delta ties its triangles.
 */
export const contactsOf = (formation: FormationType, total: number): [number, number][] => {
  const contacts: [number, number][] = [];
  const add = (from: number, to: number) => {
    if (from !== to && from < total && to < total) contacts.push(from < to ? [from, to] : [to, from]);
  };
  const around = (step: number, size: number) => {
    for (let start = 0; start < total; start += size) {
      const seats = Math.min(size, total - start);
      for (let seat = 0; seat < seats; seat += 1) add(start + seat, start + (seat + step) % seats);
    }
  };
  switch (formation) {
    case FormationType.LINE: around(1, 10); break;
    case FormationType.CIRCLE: around(2, 10); break;
    case FormationType.SHIELD: around(Math.max(1, Math.round(total / 3)), Math.max(1, total)); break;
    case FormationType.DELTA:
      for (let seat = 0; seat < total; seat += 1) { add(seat, seat + 5); add(seat, seat + 8); }
      for (let seat = 0; seat < total; seat += 1) add(seat, seat + 3);
      break;
    case FormationType.V_SHAPE:
      for (let seat = 0; seat < total; seat += 1) { add(seat, seat + 4); add(seat, seat + 8); }
      add(0, 2); add(1, 3);
      break;
    default:
      for (let seat = 0; seat < total; seat += 1) add(seat, seat < 3 ? (seat + 1) % 3 : seat + 3);
      for (let seat = 0; seat < 3; seat += 1) add(seat, seat + 6);
  }
  return contacts;
};

/**
 * The wires of a crew in a formation, never the same reaction twice. It reads
 * the drawing of the formation, not the live positions, so the same crew always
 * gives the same machine.
 */
export const planCircuit = (crew: readonly (OrbiEnergyId | undefined)[], formation: FormationType): WirePlan[] => {
  const sides = new Map<number, number>();
  const used = new Set<string>();
  const plan: WirePlan[] = [];
  for (const [from, to] of contactsOf(formation, crew.length)) {
    if (plan.length >= MAX_WIRES) break;
    const reaction = findEnergyReaction(crew[from], crew[to]);
    if (!reaction || used.has(reaction.id) || (sides.get(from) ?? 0) >= WIRES_PER_ORBI ||
        (sides.get(to) ?? 0) >= WIRES_PER_ORBI) continue;
    used.add(reaction.id);
    sides.set(from, (sides.get(from) ?? 0) + 1);
    sides.set(to, (sides.get(to) ?? 0) + 1);
    const a = calculateSwarmOffset(formation, from, crew.length, 0, 0);
    const b = calculateSwarmOffset(formation, to, crew.length, 0, 0);
    plan.push({ from, to, reaction, length: Math.hypot(a.x - b.x, a.y - b.y) });
  }
  return plan;
};

export interface Wire {
  a: string;
  b: string;
  reaction: EnergyReaction;
  /** 0 to 1; full, it waits for a shot. */
  charge: number;
  ageMs: number;
  touching: boolean;
  length: number;
}
export interface CircuitState { wires: Wire[]; key: string; fired: number }
export const createCircuit = (): CircuitState => ({ wires: [], key: "", fired: 0 });

export interface CircuitMember { id: string; energyId?: OrbiEnergyId; x: number; y: number }

/** Rewires only when the crew or the formation changed. A wire that survives keeps its charge. */
export const syncCircuit = (state: CircuitState, members: readonly CircuitMember[], formation: FormationType): boolean => {
  let key = String(formation);
  for (const { id, energyId } of members) key += `|${id}${energyId ?? ""}`;
  if (key === state.key) return false;
  state.key = key;
  const before = state.wires;
  state.wires = planCircuit(members.map(({ energyId }) => energyId), formation).map(({ from, to, reaction, length }) => {
    const a = members[from].id, b = members[to].id;
    const old = before.find((wire) => (wire.a === a && wire.b === b) || (wire.a === b && wire.b === a));
    return { a, b, reaction, charge: old?.charge ?? 0, ageMs: old?.ageMs ?? 0, touching: old?.touching ?? true, length };
  });
  return true;
};

export const stepCircuit = (state: CircuitState, members: readonly CircuitMember[], delta: number): void => {
  for (const wire of state.wires) {
    const a = members.find(({ id }) => id === wire.a), b = members.find(({ id }) => id === wire.b);
    wire.touching = Boolean(a && b) && Math.hypot(a!.x - b!.x, a!.y - b!.y) <= wire.length + WIRE_SLACK;
    if (!wire.touching) continue;
    wire.ageMs += delta;
    if (wire.ageMs >= WIRE_GROW_MS) wire.charge = Math.min(1, wire.charge + delta / WIRE_CHARGE_MS);
  }
};

/** The other half of a pair, seen from the energy that shoots. */
export const partnerIn = (reaction: EnergyReaction, energy: OrbiEnergyId | undefined): OrbiEnergyId =>
  reaction.pair[0] === energy ? reaction.pair[1] : reaction.pair[0];

/** What the shot leaving this ORBI carries of its neighbour. Taking it empties the wire. */
export const takeCharge = (state: CircuitState, memberId: string, energy: OrbiEnergyId | undefined): OrbiEnergyId | null => {
  for (const wire of state.wires) {
    if (wire.charge < 1 || !wire.touching || (wire.a !== memberId && wire.b !== memberId)) continue;
    wire.charge = 0;
    state.fired += 1;
    return partnerIn(wire.reaction, energy);
  }
  return null;
};
/** A Perfect Shift closes every contact at once. */
export const chargeAll = (state: CircuitState): void => {
  for (const wire of state.wires) { wire.charge = 1; wire.ageMs = Math.max(wire.ageMs, WIRE_GROW_MS); }
};

const SEEN_KEY = "orbi_energy_swarm_circuit_v1";
export const knowsCircuit = (): boolean => {
  try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return true; }
};
export const learnCircuit = (): void => {
  try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* it will be told again */ }
};
