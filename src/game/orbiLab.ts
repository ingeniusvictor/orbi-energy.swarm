/**
 * ES-22C — LABORATORIO ORBI.
 *
 * A quiet corner of space to understand the swarm. Twenty short puzzles, each
 * about one thing the game never stops to explain, and a free space where the
 * crew and the visitors are chosen by hand. Nobody is defeated here and nothing
 * is earned: neither credits nor findings.
 *
 * This module holds the puzzles, their stored solutions and what counts as
 * solving them. The engine runs the same combat as always and reports what
 * happened with a word. No DOM and no Math.random.
 */
import type { DuoPlanId } from "./duoPlans";
import type { PlantId } from "./powerPlants";
import { EnemyType, FormationType, type OrbiEnergyId } from "./types";

type Bilingual = Readonly<Record<"es" | "en", string>>;
const say = (es: string, en: string): Bilingual => ({ es, en });

/** Where everything is measured from: ENERGY starts here. */
export const LAB_CENTRE = { x: 800, y: 480 } as const;
export const LAB_SECTOR = 5;
/** The shield never goes below this in the laboratory. */
export const LAB_SHIELD_FLOOR = 35;

export interface LabFoe {
  type: EnemyType;
  x: number;
  y: number;
  health: number;
  /** Stays where it is. */
  still?: boolean;
  shoots?: boolean;
}
/** On a screen held upright what was to the right is below, so nobody waits out of sight. */
export const labPlace = ({ x, y }: { x: number; y: number }, upright: boolean) =>
  ({ x: LAB_CENTRE.x + (upright ? -y : x), y: LAB_CENTRE.y + (upright ? x : y) });
/** One step of a stored solution, in the words the simulator understands. */
export type LabMove =
  | { at: number; do: "MOVE" | "GUARD" | "SIGNAL"; x: number; y: number }
  | { at: number; do: "FORM"; formation: FormationType }
  | { at: number; do: "PERFECT" | "BREATH" | "BREAK" | "RAM" | "CONVERGE" | "FETCH" | "DODGE" }
  | { at: number; do: "LIGHT"; plant: PlantId };

export interface LabPuzzle {
  id: string;
  title: Bilingual;
  goal: Bilingual;
  hint: Bilingual;
  crew: readonly OrbiEnergyId[];
  formation: FormationType;
  foes: readonly LabFoe[];
  /** What the engine has to report, and how many times. `distinct` counts different ones. */
  need: { event: string; times: number; distinct?: boolean };
  /** The ORBI do not shoot: another way has to be found. */
  unarmed?: boolean;
  /** Two of the visitors will agree on this plan. */
  plan?: DuoPlanId;
  /** There are live fragments and a portal. */
  cargo?: boolean;
  /** Resonance is always full, and a beam that falls short brings everybody back. */
  charged?: boolean;
  solution: readonly LabMove[];
}

const { CRAWLER, DRONE } = EnemyType;
const { LINE, CIRCLE, DELTA, SHIELD, V_SHAPE, SCATTERED } = FormationType;
const NINE: readonly OrbiEnergyId[] = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM"];
const rock = (x: number, y: number, health = 500): LabFoe => ({ type: CRAWLER, x, y, health, still: true });
const chaser = (x: number, y: number, health = 60): LabFoe => ({ type: CRAWLER, x, y, health });
const gunner = (x: number, y: number, health = 900): LabFoe => ({ type: DRONE, x, y, health, still: true, shoots: true });

export const LAB_PUZZLES: readonly LabPuzzle[] = [
  { id: "steam", title: say("Dos energías, un golpe", "Two energies, one blow"),
    goal: say("Haz vapor dos veces", "Make steam twice"),
    hint: say("HYDRO y TERMO reaccionan si golpean al mismo enemigo casi a la vez. Acércate para que los dos alcancen", "HYDRO and TERMO react when they hit the same enemy almost at once. Come close so both can reach"),
    crew: ["HYDRO", "TERMO"], formation: LINE, foes: [rock(250, -30), rock(300, 60)], need: { event: "REACTIONS/STEAM", times: 2 },
    solution: [{ at: 0, do: "MOVE", x: 130, y: 0 }] },
  { id: "storm", title: say("Y llega la tercera", "And then a third"),
    goal: say("Convierte el vapor en una tormenta estelar", "Turn steam into a star storm"),
    hint: say("El vapor deja una nube. Si MAGNE dispara dentro de ella, nace la tormenta", "Steam leaves a cloud. When MAGNE shoots into it, the storm is born"),
    crew: ["HYDRO", "TERMO", "MAGNE"], formation: LINE, foes: [rock(220, 0, 900), rock(250, 50, 900)], need: { event: "CHAINS/STAR_STORM", times: 1 },
    solution: [{ at: 0, do: "MOVE", x: 110, y: 0 }] },
  { id: "rail", title: say("El hilo correcto", "The right thread"),
    goal: say("Une a MAGNE con KINETRIX y dispara un riel", "Join MAGNE with KINETRIX and fire a rail shot"),
    hint: say("La formación decide quién toca a quién. En Estado › Táctica ves qué conecta cada una", "The formation decides who touches whom. Status › Tactics shows what each one connects"),
    crew: ["FOTON", "HYDRO", "KINETRIX", "AERO", "QUANTUM", "MAGNE"], formation: LINE, foes: [rock(200, -40, 1_600), rock(230, 60, 1_600)],
    need: { event: "WIRE/RAIL", times: 1 }, solution: [{ at: 0, do: "FORM", formation: DELTA }, { at: 200, do: "MOVE", x: 90, y: 0 }] },
  { id: "panel", title: say("El que se queda", "The one that stays"),
    goal: say("Tus ORBI no disparan. Derriba a los tres", "Your ORBI do not shoot. Take the three down"),
    hint: say("Mantén pulsado el espacio junto a un enemigo, o pulsa T: un ORBI se queda y se vuelve instalación", "Hold a point of space next to an enemy, or press T: one ORBI stays and becomes an installation"),
    crew: ["FOTON", "TERMO", "ATON", "FOTON", "TERMO", "ATON"], formation: LINE, foes: [rock(-240, -40, 60), rock(230, -60, 60), rock(20, 210, 60)],
    need: { event: "DEFEAT", times: 3 }, unarmed: true,
    solution: [{ at: 300, do: "GUARD", x: -200, y: -10 }, { at: 700, do: "GUARD", x: 200, y: -30 }, { at: 1_100, do: "GUARD", x: 10, y: 180 }] },
  { id: "line", title: say("Línea eléctrica", "Power line"),
    goal: say("Atrapa a los enemigos en una línea eléctrica, seis veces", "Catch enemies in a power line, six times"),
    hint: say("Dos ORBI de guardia cercanos quedan unidos. Deja uno a cada lado de la fila", "Two ORBI on guard close together are joined. Leave one at each side of the row"),
    crew: ["HYDRO", "TERMO", "AERO", "KINETRIX", "FOTON"], formation: LINE, foes: [rock(190, -60, 400), rock(190, 0, 400), rock(190, 60, 400)],
    need: { event: "LINE", times: 6 }, unarmed: true,
    solution: [{ at: 300, do: "GUARD", x: 190, y: -130 }, { at: 700, do: "GUARD", x: 190, y: 130 }] },
  { id: "signal", title: say("Vayan ustedes", "You go"),
    goal: say("Derriba al que está lejos sin que tus ORBI disparen", "Take down the one far away while your ORBI do not shoot"),
    hint: say("Clic derecho sobre él, o tócalo con el dedo: ATON, KINETRIX y TERMO irán a golpearlo", "Right click on it, or tap it: ATON, KINETRIX and TERMO will go and strike it"),
    crew: ["ATON", "KINETRIX", "TERMO"], formation: LINE, foes: [rock(330, -140, 130)], need: { event: "DEFEAT", times: 1 }, unarmed: true,
    solution: [{ at: 300, do: "SIGNAL", x: 330, y: -140 }, { at: 6_800, do: "SIGNAL", x: 330, y: -140 }] },
  { id: "perfect", title: say("Justo a tiempo", "Just in time"),
    goal: say("Haz dos cambios perfectos", "Make two Perfect Shifts"),
    hint: say("Cambia de formación un instante antes de que el disparo te toque: no te daña y ganas un Respiro", "Change formation an instant before the shot touches you: it does not hurt and you earn a Breath"),
    crew: ["AERO", "AERO"], formation: DELTA, foes: [gunner(260, 0), gunner(-250, 60)], need: { event: "PERFECT", times: 2 }, unarmed: true,
    solution: [{ at: 0, do: "PERFECT" }] },
  { id: "return", title: say("Devuelto al remitente", "Return to sender"),
    goal: say("Devuelve tres disparos", "Send three shots back"),
    hint: say("Una de las seis formaciones refleja lo que toca. Búscala en Estado › Táctica y ponte en el camino", "One of the six formations reflects what it touches. Find it in Status › Tactics and stand in the way"),
    crew: ["FOTON", "TERMO", "ATON", "FOTON", "TERMO", "ATON", "FOTON", "TERMO"], formation: LINE, foes: [gunner(200, 100), gunner(-200, -100)],
    need: { event: "RETURNED", times: 3 }, unarmed: true, solution: [{ at: 0, do: "FORM", formation: V_SHAPE }] },
  { id: "crossfire", title: say("Que se peguen entre ellos", "Let them hit each other"),
    goal: say("Haz que un enemigo dispare a otro tres veces", "Make one enemy shoot another three times"),
    hint: say("Un enemigo sacado de su sitio recibe los disparos de los demás. DELTA empuja a los que se acercan, y el Dash también", "An enemy out of its place takes the shots of the others. DELTA pushes whoever comes close, and so does the Dash"),
    crew: ["KINETRIX", "KINETRIX"], formation: LINE, foes: [gunner(250, -20), gunner(-250, 20), gunner(0, -230), chaser(160, 120, 900), chaser(-160, 120, 900), chaser(150, -120, 900)],
    need: { event: "CROSSFIRE", times: 3 }, unarmed: true, solution: [{ at: 0, do: "FORM", formation: DELTA }] },
  { id: "plan", title: say("El del anillo dorado", "The one with the gold ring"),
    goal: say("Rompe un plan de dos", "Break a plan of two"),
    hint: say("Cuando dos enemigos se unan con un hilo, acércate al del anillo dorado: tus ORBI harán el resto", "When a thread joins two enemies, get close to the one with the gold ring: your ORBI will do the rest"),
    crew: ["ATON", "KINETRIX", "TERMO", "FOTON", "HYDRO", "MAGNE"], formation: LINE, foes: [chaser(260, -60, 110), chaser(280, 60, 110)],
    need: { event: "PLAN", times: 1 }, plan: "BULWARK", solution: [{ at: 0, do: "BREAK" }] },
  { id: "ram", title: say("A cabezazos", "Head first"),
    goal: say("Rompe un plan sin que tus ORBI disparen", "Break a plan while your ORBI do not shoot"),
    hint: say("El Dash también rompe un plan, si atraviesas al del anillo dorado", "The Dash breaks a plan too, if you go through the one with the gold ring"),
    crew: ["AERO", "KINETRIX"], formation: LINE, foes: [chaser(240, -60, 260), chaser(260, 60, 260)], need: { event: "PLAN", times: 1 },
    unarmed: true, plan: "OVERLOAD", solution: [{ at: 0, do: "RAM" }] },
  { id: "cargo", title: say("Directo al portal", "Straight into the portal"),
    goal: say("Lanza un fragmento dentro del portal", "Throw a fragment into the portal"),
    hint: say("Recoge un fragmento, apunta al portal verde desde fuera de su círculo y usa el Dash hacia él", "Pick up a fragment, aim at the green portal from outside its circle and Dash towards it"),
    crew: ["AERO", "HYDRO", "FOTON"], formation: LINE, foes: [], need: { event: "THROW_IN", times: 1 }, cargo: true,
    solution: [{ at: 0, do: "FETCH" }] },
  { id: "plant", title: say("Se enciende la central", "The plant lights up"),
    goal: say("Enciende una central de Hidrógeno verde", "Light a Green hydrogen plant"),
    hint: say("Pausa la partida y abre Enjambre. FOTON, HYDRO y H2NOVA juntos encienden una central", "Pause and open Swarm. FOTON, HYDRO and H2NOVA together light a plant"),
    crew: ["AERO", "KINETRIX", "FOTON", "HYDRO", "H2NOVA"], formation: LINE, foes: [rock(220, 0, 900)], need: { event: "PLANTS/GREEN_HYDROGEN", times: 1 },
    solution: [{ at: 300, do: "LIGHT", plant: "GREEN_HYDROGEN" }] },
  { id: "converge", title: say("Todos a una", "All as one"),
    goal: say("Derriba a cinco con una sola Convergencia", "Take down five with a single Convergence"),
    hint: say("El rayo atraviesa a todos los que encuentra. Ponte en la punta de la fila y suéltalo", "The beam goes through everyone it meets. Stand at the end of the row and let it go"),
    crew: NINE, formation: LINE, foes: [0, 1, 2, 3, 4, 5].map((step) => rock(130 + step * 46, -110 + step * 40, 12)),
    need: { event: "DEFEAT", times: 5 }, unarmed: true, charged: true,
    solution: [{ at: 0, do: "MOVE", x: 20, y: -205 }, { at: 2_600, do: "CONVERGE" }] },
  { id: "hole", title: say("Nace un agujero negro", "A black hole is born"),
    goal: say("Provoca una singularidad", "Cause a singularity"),
    hint: say("MAGNE y ATON hacen un colapso. QUANTUM lo convierte en agujero negro si dispara a tiempo", "MAGNE and ATON make a collapse. QUANTUM turns it into a black hole when it shoots in time"),
    crew: ["MAGNE", "ATON", "QUANTUM"], formation: LINE, foes: [rock(200, -30, 1_400), rock(230, 40, 1_400)], need: { event: "CHAINS/SINGULARITY", times: 1 },
    solution: [{ at: 0, do: "MOVE", x: 100, y: 0 }] },
  { id: "wire", title: say("Todo está conectado", "Everything is connected"),
    goal: say("Une a MAGNE con ATON y dispara dos colapsos", "Join MAGNE with ATON and fire two collapses"),
    hint: say("Son nueve y solo una formación los pone juntos. Un Cambio perfecto carga todos los hilos de golpe", "There are nine and only one formation puts them together. A Perfect Shift charges every thread at once"),
    crew: ["AERO", "QUANTUM", "ATON", "TERMO", "KINETRIX", "MAGNE", "FOTON", "H2NOVA", "HYDRO"], formation: SCATTERED,
    foes: [rock(200, -50, 4_000), rock(240, 40, 4_000)], need: { event: "WIRE/COLLAPSE", times: 2 },
    solution: [{ at: 0, do: "FORM", formation: SHIELD }, { at: 200, do: "MOVE", x: 90, y: 0 }] },
  { id: "breath", title: say("Detén el tiempo", "Stop time"),
    goal: say("Gana un Respiro y suéltalo", "Earn a Breath and let it out"),
    hint: say("Un Cambio perfecto te da un Respiro. Suéltalo con F, o con el lente morado en el teléfono", "A Perfect Shift gives you a Breath. Let it out with F, or with the purple lens on a phone"),
    crew: ["AERO", "HYDRO"], formation: DELTA, foes: [gunner(240, -40), gunner(-240, 40)], need: { event: "BREATH", times: 1 }, unarmed: true,
    solution: [{ at: 0, do: "PERFECT" }, { at: 1, do: "BREATH" }] },
  { id: "trap", title: say("Trampa nuclear", "Nuclear trap"),
    goal: say("Vienen seis y tus ORBI no disparan. Derriba a todos", "Six are coming and your ORBI do not shoot. Take them all down"),
    hint: say("ATON explota cuando alguien se acerca. MAGNE los atrae. Déjalos juntos y espera cerca", "ATON blows up when somebody comes close. MAGNE draws them in. Leave them together and wait nearby"),
    crew: ["ATON", "MAGNE", "ATON", "MAGNE", "ATON", "MAGNE"], formation: LINE,
    foes: [chaser(330, -120), chaser(360, 0), chaser(330, 120), chaser(-330, -120), chaser(-360, 0), chaser(-330, 120)],
    need: { event: "DEFEAT", times: 6 }, unarmed: true,
    solution: [{ at: 0, do: "GUARD", x: 60, y: 0 }, { at: 300, do: "GUARD", x: -60, y: 0 }, { at: 600, do: "GUARD", x: 0, y: 70 }, { at: 900, do: "GUARD", x: 0, y: -70 }] },
  { id: "two", title: say("Solo dos", "Only two"),
    goal: say("Derriba a ocho con dos ORBI", "Take down eight with two ORBI"),
    hint: say("AERO y KINETRIX hacen una ráfaga que empuja a todos. No dejes de moverte", "AERO and KINETRIX make a blast that pushes everyone. Keep moving"),
    crew: ["AERO", "KINETRIX"], formation: CIRCLE,
    foes: [chaser(330, -160, 45), chaser(360, -40, 45), chaser(360, 60, 45), chaser(330, 180, 45), chaser(-330, -160, 45), chaser(-360, -40, 45), chaser(-360, 60, 45), chaser(-330, 180, 45)],
    need: { event: "DEFEAT", times: 8 }, solution: [{ at: 0, do: "DODGE" }] },
  { id: "exam", title: say("Toda la red", "The whole grid"),
    goal: say("Provoca diez reacciones distintas", "Cause ten different reactions"),
    hint: say("Las nueve energías guardan doce reacciones. Cambia de formación para conectar otras parejas", "The nine energies hold twelve reactions. Change formation to connect other pairs"),
    crew: NINE, formation: SHIELD, foes: [rock(190, -60, 6_000), rock(230, 20, 6_000), rock(180, 90, 6_000)],
    need: { event: "REACTIONS/", times: 10, distinct: true },
    solution: [{ at: 0, do: "MOVE", x: 70, y: 0 }, { at: 9_000, do: "FORM", formation: LINE }, { at: 18_000, do: "FORM", formation: CIRCLE }, { at: 27_000, do: "FORM", formation: DELTA }] },
];
export const LAB_INDEX: ReadonlyMap<string, number> = new Map(LAB_PUZZLES.map(({ id }, index) => [id, index]));

// --- THE FREE SPACE ---
export type LabVisitors = "STILL" | "COME" | "SHOOT" | "PLAN";
export const LAB_VISITORS: Readonly<Record<LabVisitors, Bilingual>> = {
  STILL: say("Quietos", "Still"), COME: say("Vienen por ti", "They come for you"), SHOOT: say("Disparan", "They shoot"), PLAN: say("Con un plan", "With a plan"),
};
export const LAB_CREW_MAX = 12;
export const visitorsOf = (kind: LabVisitors): readonly LabFoe[] => kind === "STILL"
  ? [rock(210, -70, 700), rock(240, 0, 700), rock(210, 70, 700), rock(-230, 0, 700)]
  : kind === "SHOOT" ? [gunner(250, -60, 260), gunner(250, 70, 260), gunner(-260, 0, 260)]
  : kind === "PLAN" ? [chaser(270, -60, 140), chaser(280, 60, 140), chaser(-280, 30, 80)]
  : [chaser(330, -140, 70), chaser(350, 0, 70), chaser(330, 140, 70), chaser(-330, -90, 70), chaser(-340, 90, 70)];

// --- A SESSION ---
export interface LabState {
  /** Null in the free space. */
  puzzle: LabPuzzle | null;
  crew: OrbiEnergyId[];
  upright: boolean;
  visitors: LabVisitors;
  tally: Map<string, number>;
  ageMs: number;
  solvedMs: number;
  /** Where each of those that stay still belongs: a blow moves them, and they come back. */
  homes: Map<string, { x: number; y: number }>;
  /** Until a beam that fell short is forgotten. */
  beamMs: number;
}
export const openLab = (puzzle: LabPuzzle | null, crew: readonly OrbiEnergyId[] = ["FOTON", "HYDRO", "TERMO"], visitors: LabVisitors = "STILL"): LabState =>
  ({ puzzle, upright: false, crew: [...(puzzle?.crew ?? crew)], visitors, tally: new Map(), ageMs: 0, solvedMs: -1, beamMs: 0, homes: new Map() });

export const settleFoes = (homes: LabState["homes"], foes: readonly { id: string; x: number; y: number }[], deltaMs: number): void => {
  const share = 1 - Math.exp(-deltaMs / 420);
  for (const foe of foes) {
    const home = homes.get(foe.id);
    if (!home) continue;
    foe.x += (home.x - foe.x) * share;
    foe.y += (home.y - foe.y) * share;
  }
};

export const labProgress = ({ puzzle, tally }: LabState): number => {
  if (!puzzle) return 0;
  const { event, times, distinct } = puzzle.need;
  let count = 0;
  for (const [id, seen] of tally) if (id === event || (event.endsWith("/") && id.startsWith(event))) count += distinct ? 1 : seen;
  return Math.min(times, count);
};
/** Writes down something that happened. True only in the instant the puzzle is solved. */
export const noteLab = (state: LabState, event: string): boolean => {
  if (state.solvedMs >= 0) return false;
  state.tally.set(event, (state.tally.get(event) ?? 0) + 1);
  if (!state.puzzle || labProgress(state) < state.puzzle.need.times) return false;
  state.solvedMs = 0;
  return true;
};

const KEY = "orbi_energy_swarm_lab_v1";
export const loadLab = (): ReadonlySet<string> => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return new Set(Array.isArray(raw) ? raw.filter((id): id is string => typeof id === "string" && LAB_INDEX.has(id)) : []);
  } catch { return new Set(); }
};
export const saveLab = (id: string): ReadonlySet<string> => {
  const solved = new Set([...loadLab(), id]);
  try { localStorage.setItem(KEY, JSON.stringify([...solved])); } catch { /* it was solved anyway */ }
  return solved;
};
/** The next one still dark after this, or simply the next. */
export const nextPuzzle = (index: number, solved: ReadonlySet<string>): number | null => {
  for (let step = 1; step < LAB_PUZZLES.length; step += 1) {
    const other = (index + step) % LAB_PUZZLES.length;
    if (!solved.has(LAB_PUZZLES[other].id)) return other;
  }
  return index + 1 < LAB_PUZZLES.length ? index + 1 : null;
};
