/**
 * ES-21D — CARGA VIVA.
 *
 * The fragments of the transport mission are alive: each one helps the pilot
 * and gets in the way while it is carried. The Dash throws the last one, which
 * bursts where it lands and can be picked up again, or goes straight into the
 * portal if the aim is good. Nobody is ever forced to keep one.
 *
 * Pure rules: it reports hits, harm and pulls, and the engine applies them with
 * its usual systems. The mission itself still belongs to sectorMissions.ts.
 */
type Bilingual = Readonly<Record<"es" | "en", string>>;
interface Point { x: number; y: number }

export type CargoKind = "STORM" | "FROST" | "VOID" | "EMBER";
export const CARGO_KINDS: readonly CargoKind[] = ["STORM", "FROST", "VOID", "EMBER"];

export interface CargoSpec { color: string; name: Bilingual; short: Bilingual; rule: Bilingual }
export const CARGO: Readonly<Record<CargoKind, CargoSpec>> = {
  STORM: { color: "#fde047", name: { es: "Núcleo de tormenta", en: "Storm core" }, short: { es: "Tormenta", en: "Storm" },
    rule: { es: "Fulmina a los que se acercan, pero a veces te da a ti", en: "It strikes whoever comes close, and sometimes you" } },
  FROST: { color: "#a5f3fc", name: { es: "Cometa de escarcha", en: "Frost comet" }, short: { es: "Escarcha", en: "Frost" },
    rule: { es: "Congela el paso de los enemigos y también el tuyo", en: "It slows your enemies down, and you too" } },
  VOID: { color: "#c084fc", name: { es: "Pequeño agujero negro", en: "Small black hole" }, short: { es: "Agujero negro", en: "Black hole" },
    rule: { es: "Atrae los cristales de lejos, y a los enemigos con ellos", en: "It draws far crystals in, and the enemies with them" } },
  EMBER: { color: "#fb923c", name: { es: "Brasa de estrella", en: "Star ember" }, short: { es: "Brasa", en: "Ember" },
    rule: { es: "Tu enjambre pega 25 % más, pero te quema si tardas", en: "Your swarm hits 25% harder, but it burns if you take long" } },
};

/** The same sector always deals the same cargo, and the four kinds go around before one repeats. */
export const cargoOf = (sector: number, index: number): CargoKind =>
  CARGO_KINDS[(((Math.trunc(sector) + index) % 4) + 4) % 4];

export const STORM_REACH = 240;
export const STORM_EVERY_MS = 1_500;
export const STORM_BITES_MS = 6_000;
export const FROST_REACH = 185;
export const FROST_PACE = 0.86;
export const VOID_ITEMS = 440;
export const VOID_FOES = 320;
export const EMBER_POWER = 0.25;
/** How long an ember can be carried before it burns. */
export const EMBER_PATIENCE_MS = 8_000;
export const THROW_DISTANCE = 175;
export const BURST_REACH = 190;
/** Below this shield a cargo never hurts: it cannot end a run. */
export const CARGO_MERCY = 20;

export interface CargoHold {
  stormMs: number;
  biteMs: number;
  emberMs: number;
  burnMs: number;
  /** Bolts still visible. */
  bolts: { from: Point; to: Point; ageMs: number }[];
  bursts: (Point & { kind: CargoKind; ageMs: number })[];
  /** Kinds already explained in this run, and the words on screen. */
  told: Set<CargoKind>;
  notice: { kind: CargoKind; ageMs: number } | null;
}
export const createCargoHold = (): CargoHold => ({
  stormMs: 0, biteMs: 0, emberMs: 0, burnMs: 0, bolts: [], bursts: [], told: new Set(), notice: null,
});

export interface CargoFoe extends Point { size: number; maxHealth: number; isDead: boolean; isBoss?: boolean; slowTimer?: number }
export interface CargoInput<F extends CargoFoe, I extends Point> {
  deltaMs: number;
  carried: readonly (Point & { cargo: CargoKind })[];
  pilot: Point;
  foes: readonly F[];
  items: readonly I[];
}
export interface CargoStep<F> { impacts: { foe: F; damage: number }[]; harm: number; bolted: boolean }

const countOf = (carried: CargoInput<CargoFoe, Point>["carried"], kind: CargoKind) =>
  carried.reduce((sum, { cargo }) => sum + (cargo === kind ? 1 : 0), 0);

export const CARGO_NOTICE_MS = 5_200;
export const BOLT_MS = 170;
export const BURST_MS = 620;

export const stepCargo = <F extends CargoFoe, I extends Point>(hold: CargoHold, input: CargoInput<F, I>): CargoStep<F> => {
  const { deltaMs, carried, pilot } = input, frames = deltaMs / (1_000 / 60);
  const step: CargoStep<F> = { impacts: [], harm: 0, bolted: false };
  hold.bolts = hold.bolts.filter((bolt) => (bolt.ageMs += deltaMs) < BOLT_MS);
  hold.bursts = hold.bursts.filter((burst) => (burst.ageMs += deltaMs) < BURST_MS);
  if (hold.notice && (hold.notice.ageMs += deltaMs) >= CARGO_NOTICE_MS) hold.notice = null;
  const foes = input.foes.filter(({ isDead }) => !isDead);
  const near = (point: Point) => Math.hypot(point.x - pilot.x, point.y - pilot.y);

  const storm = countOf(carried, "STORM");
  if (storm > 0) {
    hold.stormMs += deltaMs * storm;
    hold.biteMs += deltaMs;
    if (hold.stormMs >= STORM_EVERY_MS) {
      const target = foes.filter((foe) => near(foe) < STORM_REACH + foe.size).sort((a, b) => near(a) - near(b))[0];
      if (target) {
        hold.stormMs = 0;
        step.bolted = true;
        const from = carried.find(({ cargo }) => cargo === "STORM")!;
        hold.bolts.push({ from: { x: from.x, y: from.y }, to: { x: target.x, y: target.y }, ageMs: 0 });
        step.impacts.push({ foe: target, damage: 14 + (target.isBoss ? 0 : target.maxHealth * 0.16) });
      }
    }
    if (hold.biteMs >= STORM_BITES_MS) {
      hold.biteMs = 0;
      const from = carried.find(({ cargo }) => cargo === "STORM")!;
      hold.bolts.push({ from: { x: from.x, y: from.y }, to: { ...pilot }, ageMs: 0 });
      step.harm += 3;
    }
  } else { hold.stormMs = 0; hold.biteMs = 0; }

  if (countOf(carried, "FROST") > 0) {
    for (const foe of foes) if (near(foe) < FROST_REACH + foe.size) foe.slowTimer = Math.max(foe.slowTimer ?? 0, 420);
  }

  if (countOf(carried, "VOID") > 0) {
    const draw = (point: Point, pull: number) => {
      const gap = near(point);
      if (gap < 1) return;
      const walked = Math.min(gap, pull * frames);
      point.x += (pilot.x - point.x) / gap * walked;
      point.y += (pilot.y - point.y) / gap * walked;
    };
    for (const item of input.items) if (near(item) < VOID_ITEMS) draw(item, 6.5);
    for (const foe of foes) if (!foe.isBoss && near(foe) < VOID_FOES && near(foe) > 60) draw(foe, 0.75);
  }

  if (countOf(carried, "EMBER") > 0) {
    hold.emberMs += deltaMs;
    if (hold.emberMs > EMBER_PATIENCE_MS) {
      hold.burnMs += deltaMs;
      if (hold.burnMs >= 1_000) { hold.burnMs -= 1_000; step.harm += 1.5; }
    }
  } else { hold.emberMs = 0; hold.burnMs = 0; }
  return step;
};

/** How fast ENERGY flies and how hard the swarm hits with this on its back. */
export const cargoPace = (carried: readonly { cargo?: CargoKind }[]): number =>
  carried.some(({ cargo }) => cargo === "FROST") ? FROST_PACE : 1;
export const cargoPower = (carried: readonly { cargo?: CargoKind }[]): number =>
  carried.some(({ cargo }) => cargo === "EMBER") ? 1 + EMBER_POWER : 1;

/** Thrown with the Dash: every kind goes off in its own way. */
export const burstCargo = <F extends CargoFoe>(hold: CargoHold, kind: CargoKind, at: Point, foes: readonly F[]): CargoStep<F> => {
  hold.bursts.push({ x: at.x, y: at.y, kind, ageMs: 0 });
  const step: CargoStep<F> = { impacts: [], harm: 0, bolted: false };
  const gap = (foe: Point) => Math.hypot(foe.x - at.x, foe.y - at.y);
  const reached = foes.filter((foe) => !foe.isDead && gap(foe) < BURST_REACH + foe.size).sort((a, b) => gap(a) - gap(b));
  const share = { STORM: 0.45, FROST: 0.12, VOID: 0.25, EMBER: 0.55 }[kind];
  for (const foe of kind === "STORM" ? reached.slice(0, 6) : reached) {
    step.impacts.push({ foe, damage: 18 + (foe.isBoss ? 0 : foe.maxHealth * share) });
    if (kind === "STORM") hold.bolts.push({ from: { ...at }, to: { x: foe.x, y: foe.y }, ageMs: 0 });
    if (kind === "FROST") foe.slowTimer = Math.max(foe.slowTimer ?? 0, 3_200);
    if (kind === "VOID" && !foe.isBoss) { foe.x += (at.x - foe.x) * 0.7; foe.y += (at.y - foe.y) * 0.7; }
  }
  return step;
};

/** The first time each kind comes aboard, it says what it does. */
export const tellCargo = (hold: CargoHold, kind: CargoKind): void => {
  if (hold.told.has(kind)) return;
  hold.told.add(kind);
  hold.notice = { kind, ageMs: 0 };
};
