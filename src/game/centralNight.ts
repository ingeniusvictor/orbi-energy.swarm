/**
 * ES-28B — NOCHE EN LA CENTRAL.
 *
 * A station holds a small sun, and a planet passes in front of the great one
 * three times. By day the pilot gathers energy and leaves ORBI on guard; by
 * night, whatever was built has to be enough. The energy gathered is what the
 * station spends before it is hurt. When the light returns, the dark burns.
 *
 * It decides the clock, who comes and what the station suffers. Movement,
 * shots and damage to the enemies are the engine's. No DOM, no Math.random.
 */
import type { Point } from "./nula";

export type NightPhase = "DAY" | "DUSK" | "NIGHT" | "DAWN";
export const NIGHTS = 3;
export const NIGHT_POSTS = 6;
export const PHASE_MS: Readonly<Record<NightPhase, readonly number[]>> = {
  DAY: [38_000, 34_000, 32_000], DUSK: [3_500, 3_500, 3_500], NIGHT: [42_000, 46_000, 50_000], DAWN: [4_200, 4_200, 4_200],
};
const NEXT: Readonly<Record<NightPhase, NightPhase>> = { DAY: "DUSK", DUSK: "NIGHT", NIGHT: "DAWN", DAWN: "DAY" };
export const CORE_REACH = 92;
export const CORE_CARE = 230;
export const CHARGE_EACH = 4;
export type NightFoeKind = "CRAWLER" | "PARASITE" | "DRONE" | "SPLITTER" | "DISRUPTOR" | "BLACKOUT_ELITE";
/** Who comes each night, in this order and over and over; and how many until the light returns. */
export const NIGHT_CAST: readonly { order: readonly NightFoeKind[]; count: number }[] = [
  { count: 30, order: ["CRAWLER", "CRAWLER", "PARASITE", "CRAWLER", "DRONE"] },
  { count: 42, order: ["CRAWLER", "PARASITE", "SPLITTER", "DRONE", "CRAWLER", "PARASITE"] },
  { count: 54, order: ["CRAWLER", "SPLITTER", "PARASITE", "DISRUPTOR", "CRAWLER", "DRONE", "PARASITE"] },
];
/** The strongest of each night arrives when it is darkest. */
const CHAMPIONS: readonly number[] = [1, 2, 3];
const BITE: Readonly<Record<NightFoeKind, number>> = { CRAWLER: 3, PARASITE: 2, DRONE: 2, SPLITTER: 4, DISRUPTOR: 4, BLACKOUT_ELITE: 9 };
const BITE_MS = 1_000;

export interface NightState {
  readonly seed: number;
  night: number;
  phase: NightPhase;
  leftMs: number;
  core: Point & { integrity: number };
  /** What was gathered by day, from 0 to 100. It is spent first. */
  charge: number;
  sent: number;
  champions: number;
  sendMs: number;
  /** Which side of the dark they come from now; it turns as the night goes on. */
  side: number;
  biteMs: Map<string, number>;
  hurtMs: number;
  giftMs: number;
  ageMs: number;
  outcome: "HOLDING" | "WON" | "LOST";
}
export const createNight = (seed: number, core: Point): NightState => ({
  seed, night: 1, phase: "DAY", leftMs: PHASE_MS.DAY[0], core: { ...core, integrity: 100 }, charge: 0, sent: 0, champions: 0, sendMs: 0,
  side: (seed % 628) / 100, biteMs: new Map(), hurtMs: 9e9, giftMs: 1_500, ageMs: 0, outcome: "HOLDING",
});
export const phaseLength = ({ phase, night }: Pick<NightState, "phase" | "night">): number => PHASE_MS[phase][night - 1];
/** 0 in full day, 1 when the planet covers the sun. */
export const darkness = (state: NightState): number => {
  const share = 1 - state.leftMs / phaseLength(state);
  return state.phase === "DAY" ? 0 : state.phase === "DUSK" ? share : state.phase === "NIGHT" ? 1 : Math.max(0, 1 - share * 1.6);
};
/** From one dawn to the next: where the sun and the planet are on the clock that is always on screen. */
export const dayShare = (state: NightState): number => {
  const order: readonly NightPhase[] = ["DAY", "DUSK", "NIGHT", "DAWN"], at = order.indexOf(state.phase);
  const total = order.reduce((sum, phase) => sum + PHASE_MS[phase][state.night - 1], 0);
  return (order.slice(0, at).reduce((sum, phase) => sum + PHASE_MS[phase][state.night - 1], 0) + phaseLength(state) - state.leftMs) / total;
};
export const gather = (state: NightState, pieces: number): void => { state.charge = Math.min(100, state.charge + pieces * CHARGE_EACH); };

const roll = (seed: number): number => { const wave = Math.sin(seed * 12.9898 + 78.233) * 43_758.5453; return wave - Math.floor(wave); };
/** Two of every three want the station. The rest come for whoever defends it, if it is near. */
export const wantsCore = (id: string, foe: Point, pilot: Point): boolean =>
  Math.hypot(foe.x - pilot.x, foe.y - pilot.y) > 240 || (id.charCodeAt(id.length - 1) + id.length) % 3 !== 0;

export interface NightFoe extends Point { id: string; type: string; size: number; isDead: boolean }
export interface NightInput<F extends NightFoe> { deltaMs: number; pilot: Point; foes: readonly F[]; arena: { width: number; height: number }; room: number }
export interface NightStep<F> {
  sends: { kind: NightFoeKind; x: number; y: number }[];
  /** Crystals and new ORBI that drift in by day. */
  gifts: (Point & { kind: "ENERGY" | "ORBI" })[];
  bites: { foe: F; damage: number }[];
  /** The light returned: whoever is still there burns. */
  burnt: readonly F[];
  began: NightPhase | null;
}
export const stepNight = <F extends NightFoe>(state: NightState, input: NightInput<F>): NightStep<F> => {
  const { deltaMs, foes, pilot, arena } = input, { core } = state;
  const step: NightStep<F> = { sends: [], gifts: [], bites: [], burnt: [], began: null };
  if (state.outcome !== "HOLDING") return step;
  state.ageMs += deltaMs;
  state.hurtMs += deltaMs;
  state.leftMs -= deltaMs;
  if (state.leftMs <= 0) {
    if (state.phase === "DAWN") {
      if (state.night >= NIGHTS) { state.outcome = "WON"; return step; }
      state.night += 1;
    }
    state.phase = NEXT[state.phase];
    state.leftMs = phaseLength(state);
    step.began = state.phase;
    if (state.phase === "NIGHT") Object.assign(state, { sent: 0, champions: 0, sendMs: 600 });
    if (state.phase === "DAY") { state.giftMs = 700; core.integrity = Math.min(100, core.integrity + 30); }
    if (state.phase === "DAWN") { step.burnt = foes.filter(({ isDead }) => !isDead); state.biteMs.clear(); }
  }
  const edge = (angle: number): Point => {
    // From the middle to the border, whatever the shape of the arena.
    const reach = Math.min((arena.width / 2 - 26) / Math.max(1e-3, Math.abs(Math.cos(angle))), (arena.height / 2 - 26) / Math.max(1e-3, Math.abs(Math.sin(angle))));
    return { x: arena.width / 2 + Math.cos(angle) * reach, y: arena.height / 2 + Math.sin(angle) * reach };
  };
  if (state.phase === "NIGHT") {
    const cast = NIGHT_CAST[state.night - 1], length = phaseLength(state), gone = length - state.leftMs;
    state.sendMs -= deltaMs;
    // Nobody new arrives in the last seconds: the night ends with what is already there.
    if (state.sendMs <= 0 && state.sent < cast.count && state.leftMs > 5_000 && input.room > 0) {
      state.sendMs += (length - 8_000) / cast.count;
      const angle = state.side + gone * 0.00006 * (state.seed % 2 ? 1 : -1) + (roll(state.seed + state.sent * 7 + state.night * 131) - 0.5) * (0.9 + state.night * 0.5) + (state.sent % 3 === 2 ? Math.PI : 0);
      step.sends.push({ kind: cast.order[state.sent % cast.order.length], ...edge(angle) });
      state.sent += 1;
    }
    if (state.champions < CHAMPIONS[state.night - 1] && gone > length * (0.42 + state.champions * 0.16)) {
      step.sends.push({ kind: "BLACKOUT_ELITE", ...edge(state.side + 1.3 + state.champions * 2.2) });
      state.champions += 1;
    }
  } else if (state.phase === "DAY") {
    state.giftMs -= deltaMs;
    if (state.giftMs <= 0) {
      state.giftMs += 2_300;
      const turn = Math.floor(state.ageMs / 2_300), angle = roll(state.seed + turn * 3) * Math.PI * 2, out = 0.34 + roll(state.seed + turn * 5) * 0.55;
      const far = edge(angle), x = arena.width / 2 + (far.x - arena.width / 2) * out, y = arena.height / 2 + (far.y - arena.height / 2) * out;
      // A vein of crystals drifts in, and every third one brings somebody.
      for (let piece = 0; piece < 3; piece += 1) step.gifts.push({ kind: "ENERGY", x: x + Math.cos(piece * 2.1 + turn) * 30, y: y + Math.sin(piece * 2.1 + turn) * 30 });
      if (turn % 3 === 0) step.gifts.push({ kind: "ORBI", x: x + 6, y: y - 46 });
    }
  }
  for (const foe of foes) {
    if (foe.isDead || Math.hypot(foe.x - core.x, foe.y - core.y) > CORE_REACH + foe.size) continue;
    const next = (state.biteMs.get(foe.id) ?? BITE_MS * 0.45) - deltaMs;
    state.biteMs.set(foe.id, next > 0 ? next : BITE_MS);
    if (next > 0) continue;
    const damage = BITE[foe.type as NightFoeKind] ?? 3, spent = Math.min(state.charge, damage);
    state.charge -= spent;
    core.integrity = Math.max(0, core.integrity - (damage - spent));
    state.hurtMs = 0;
    step.bites.push({ foe, damage });
  }
  // Whoever stays by it lends a hand.
  if (state.hurtMs > 1_500 && Math.hypot(pilot.x - core.x, pilot.y - core.y) < CORE_CARE) core.integrity = Math.min(100, core.integrity + deltaMs * 0.0011);
  if (core.integrity <= 0) state.outcome = "LOST";
  return step;
};
