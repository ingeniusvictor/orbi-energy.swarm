import { isTallWorld, standing, WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { CARGO, cargoOf, THROW_DISTANCE, type CargoKind } from "./liveCargo";

/**
 * ES-15A — every sector asks for something different. Missions run inside the
 * sector they belong to: completing one pays, ignoring it never blocks the run.
 *
 * Pure simulation: no DOM, no Math.random, no damage of its own. It reports
 * what happened and the engine answers through its usual systems.
 */
export type MissionKind =
  | "TOWERS" | "SPARKS" | "CAGES" | "REACTOR" | "HAUL" | "LIGHT" | "ESCORT" | "ZONES";
export type MissionScene = "CAMPAIGN" | "ASTERIA" | "FERRUM" | "PYRA" | "RIFT";
export type MissionOutcome = "ACTIVE" | "DONE" | "FAILED" | "MISSED";
type Bilingual = Readonly<Record<"es" | "en", string>>;

export interface MissionText { title: Bilingual; how: Bilingual }
export const MISSION_TEXT: Readonly<Record<MissionKind, MissionText>> = {
  TOWERS: {
    title: { es: "Enciende las tres estrellas", en: "Light the three stars" },
    how: { es: "Quédate junto a cada una hasta que despierte", en: "Stay next to each one until it wakes up" },
  },
  SPARKS: {
    title: { es: "Atrapa las chispas fugitivas", en: "Catch the runaway sparks" },
    how: { es: "Se cansan: persíguelas o usa el Dash", en: "They get tired: chase them or Dash" },
  },
  CAGES: {
    title: { es: "Libera a los ORBI presos", en: "Free the captive ORBI" },
    how: { es: "Dash para romper la materia oscura, o quédate a su lado", en: "Dash through the dark matter, or stay by it" },
  },
  REACTOR: {
    title: { es: "Protege el sol naciente", en: "Protect the newborn sun" },
    how: { es: "Aleja a los que lo ataquen; contigo cerca se recupera", en: "Clear its attackers; it recovers near you" },
  },
  HAUL: {
    title: { es: "Recupera la energía perdida", en: "Recover the lost energy" },
    how: { es: "Cada fragmento ayuda y estorba: llévalos al portal", en: "Each fragment helps and hinders: carry them to the portal" },
  },
  LIGHT: {
    title: { es: "No salgas de la luz", en: "Stay inside the light" },
    how: { es: "El claro se mueve y afuera hace frío", en: "The clearing moves, and outside it is cold" },
  },
  ESCORT: {
    title: { es: "Escolta el arca de luz", en: "Escort the ark of light" },
    how: { es: "Avanza contigo cerca y sin enemigos encima", en: "It moves when you are near and it is clear" },
  },
  ZONES: {
    title: { es: "Carga el pulso final", en: "Charge the final pulse" },
    how: { es: "Aguanta dentro de cada círculo", en: "Hold your ground inside each circle" },
  },
};

/** Sectors 2 to 9; the first one belongs to the story and the tenth to the boss. */
const ROUTES: Readonly<Record<Exclude<MissionScene, "RIFT">, readonly MissionKind[]>> = {
  CAMPAIGN: ["TOWERS", "SPARKS", "CAGES", "REACTOR", "HAUL", "LIGHT", "ESCORT", "ZONES"],
  ASTERIA: ["SPARKS", "TOWERS", "ESCORT", "CAGES", "LIGHT", "HAUL", "REACTOR", "ZONES"],
  FERRUM: ["CAGES", "ESCORT", "REACTOR", "HAUL", "TOWERS", "SPARKS", "LIGHT", "ZONES"],
  PYRA: ["HAUL", "LIGHT", "TOWERS", "SPARKS", "CAGES", "ESCORT", "REACTOR", "ZONES"],
};
const INFINITE_ORDER: readonly MissionKind[] =
  ["CAGES", "TOWERS", "HAUL", "SPARKS", "ESCORT", "LIGHT", "REACTOR"];

/** Infinite alternates: a mission, then a sector of pure fight. */
export const planMission = (
  scene: MissionScene, sector: number, infinite: boolean,
): MissionKind | null => {
  if (infinite) {
    if (sector < 11 || sector % 2 === 0 || sector % 5 === 0) return null;
    return INFINITE_ORDER[Math.floor((sector - 11) / 2) % INFINITE_ORDER.length];
  }
  return scene === "RIFT" ? null : ROUTES[scene][sector - 2] ?? null;
};

export const MISSIONS_PER_UPGRADE = 3;
export const TOWER_REACH = 108;
export const TOWER_CHARGE_MS = 2_600;
export const TOWER_PULSE_MS = 2_300;
export const TOWER_PULSE_RADIUS = 185;
export const SPARK_REACH = 40;
export const SPARK_SCARE = 250;
export const SPARK_RUN_MS = 1_500;
export const SPARK_TIRED_MS = 1_600;
export const SPARK_SPEED = 5.7;
export const CAGE_REACH = 74;
export const CAGE_STAND_MS = 4_200;
export const REACTOR_RADIUS = 62;
export const REACTOR_REPAIR_REACH = 190;
export const CRYSTAL_REACH = 46;
export const PAD_REACH = 92;
export const LIGHT_RADIUS = 200;
export const LIGHT_NEEDED_MS = 17_000;
export const LIGHT_GRACE_MS = 1_600;
export const ESCORT_REACH = 185;
export const ESCORT_CLEAR = 74;
export const ESCORT_SPEED = 2.05;
export const ZONE_REACH = 128;
export const ZONE_HOLD_MS = 4_600;

export interface MissionPoint { x: number; y: number }
export interface MissionNode extends MissionPoint {
  /** 0 to 1: charge, damage taken or distance, depending on the mission. */
  progress: number;
  done: boolean;
  /** Free timer: tower pulses, spark stamina, crystal cooldown. */
  clockMs: number;
  vx: number;
  vy: number;
  carried: boolean;
  /** ES-21D: what this fragment does while it is carried. */
  cargo?: CargoKind;
}
export interface MissionState {
  readonly kind: MissionKind;
  readonly key: string;
  outcome: MissionOutcome;
  ageMs: number;
  nodes: MissionNode[];
  /** Pad, destination or moving light. */
  anchor: MissionPoint;
  path: MissionPoint[];
  leg: number;
  integrity: number;
  lightMs: number;
  coldMs: number;
  /** Escort: why it is not moving, for the pilot to read. */
  halted: "NONE" | "FAR" | "BLOCKED";
  underAttack: boolean;
  /** The star or cage where only its ORBI are working right now. */
  helped?: MissionNode | null;
  /** ES-21D: the Dash throws once, when it starts. */
  wasDashing?: boolean;
}

export type MissionEvent =
  | { type: "NODE_DONE" | "DROPPED" | "COLD" | "UNDER_ATTACK"; x: number; y: number }
  | { type: "PICKED" | "THROWN"; x: number; y: number; cargo?: CargoKind; delivered?: boolean }
  | { type: "PULSE"; x: number; y: number; radius: number }
  | { type: "COMPLETE" | "FAILED"; x: number; y: number };

export interface MissionInput {
  deltaMs: number;
  x: number;
  y: number;
  dashing: boolean;
  /** Where ENERGY moved in this step: a throw follows it. */
  movedX?: number;
  movedY?: number;
  wasHit: boolean;
  enemies: readonly { x: number; y: number; size: number; isDead: boolean; isBoss?: boolean }[];
  /** ES-19C: ORBI sent by signal to work at a star or a cage, slower than ENERGY. */
  helpers?: readonly MissionPoint[];
  helperShare?: number;
}

const clampX = (x: number) => Math.max(90, Math.min(WORLD_WIDTH - 90, x));
const clampY = (y: number) => Math.max(110, Math.min(WORLD_HEIGHT - 90, y));
const far = (a: MissionPoint, x: number, y: number) => Math.hypot(a.x - x, a.y - y);
const node = (x: number, y: number): MissionNode => ({
  x: clampX(x), y: clampY(y), progress: 0, done: false, clockMs: 0, vx: 0, vy: 0, carried: false,
});

/** Deterministic spread: the same sector always lays out the same mission. */
const scatter = (count: number, seed: number, along: number, across: number): MissionNode[] => {
  const [radiusX, radiusY] = standing(along, across);
  return Array.from({ length: count }, (_, index) => {
    const angle = seed * 1.37 + (index / count) * Math.PI * 2;
    const wobble = 0.86 + 0.14 * Math.sin(seed * 5.1 + index * 2.3);
    return node(WORLD_WIDTH / 2 + Math.cos(angle) * radiusX * wobble,
      WORLD_HEIGHT / 2 + Math.sin(angle) * radiusY * wobble);
  });
};

/** ES-24B: standing up, whoever is accompanied climbs: always ahead, swaying from side to side. */
const climb = (side: number): MissionPoint[] => [
  { x: clampX(WORLD_WIDTH / 2 + side * 130), y: clampY(WORLD_HEIGHT * 0.56) },
  { x: clampX(WORLD_WIDTH / 2 - side * 170), y: clampY(WORLD_HEIGHT * 0.4) },
  { x: clampX(WORLD_WIDTH / 2 + side * 90), y: clampY(WORLD_HEIGHT * 0.24) },
];

export const createMission = (
  kind: MissionKind, sector: number, key: string, player: MissionPoint,
): MissionState => {
  const state: MissionState = {
    kind, key, outcome: "ACTIVE", ageMs: 0, nodes: [], path: [], leg: 0,
    anchor: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 },
    integrity: 100, lightMs: 0, coldMs: 0, halted: "NONE", underAttack: false,
  };
  if (kind === "TOWERS") state.nodes = scatter(3, sector, 430, 260);
  if (kind === "SPARKS") state.nodes = scatter(3, sector, 330, 220);
  if (kind === "CAGES") state.nodes = scatter(3, sector + 1, 470, 280);
  if (kind === "ZONES") state.nodes = scatter(3, sector + 2, 340, 210);
  if (kind === "HAUL") {
    state.nodes = scatter(5, sector, 560, 330);
    state.nodes.forEach((item, index) => { item.cargo = cargoOf(sector, index); });
    state.anchor = { x: clampX(player.x), y: clampY(player.y + 40) };
  }
  if (kind === "LIGHT" || kind === "ESCORT") {
    const side = player.x < WORLD_WIDTH / 2 ? 1 : -1;
    const start = { x: clampX(player.x + side * 70), y: clampY(player.y - 60) };
    const rise = player.y < WORLD_HEIGHT / 2 ? 1 : -1;
    state.path = [
      start,
      { x: clampX(WORLD_WIDTH / 2 + side * 60), y: clampY(WORLD_HEIGHT / 2 + rise * 230) },
      { x: clampX(WORLD_WIDTH / 2 + side * 430), y: clampY(WORLD_HEIGHT / 2 + rise * 60) },
      { x: clampX(WORLD_WIDTH / 2 + side * 520), y: clampY(WORLD_HEIGHT / 2 - rise * 250) },
    ];
    if (isTallWorld()) state.path = [start, ...climb(side)];
    if (kind === "LIGHT") {
      if (isTallWorld()) state.path.push({ x: clampX(WORLD_WIDTH / 2 - side * 210), y: clampY(WORLD_HEIGHT * 0.44) });
      else state.path.push({ x: clampX(WORLD_WIDTH / 2 - side * 120), y: clampY(WORLD_HEIGHT / 2 - rise * 200) });
      state.path.push(start);
    }
    state.anchor = { ...start };
  }
  return state;
};

/** How many of how many, for the panel. */
export const projectMissionCount = (state: MissionState): { done: number; total: number } | null =>
  state.nodes.length > 0
    ? { done: state.nodes.filter((item) => item.done).length, total: state.nodes.length } : null;

export const projectMissionProgress = (state: MissionState): number => {
  if (state.outcome === "DONE") return 1;
  if (state.kind === "REACTOR") return state.integrity / 100;
  if (state.kind === "LIGHT") return Math.min(1, state.lightMs / LIGHT_NEEDED_MS);
  if (state.kind === "ESCORT") {
    let total = 0, walked = 0;
    for (let leg = 1; leg < state.path.length; leg += 1) {
      const length = Math.hypot(state.path[leg].x - state.path[leg - 1].x, state.path[leg].y - state.path[leg - 1].y);
      total += length;
      if (leg <= state.leg) walked += length;
      else if (leg === state.leg + 1) {
        walked += length - Math.min(length, far(state.path[leg], state.anchor.x, state.anchor.y));
      }
    }
    return total > 0 ? walked / total : 0;
  }
  return state.nodes.reduce((sum, item) => sum + (item.done ? 1 : item.progress), 0) / state.nodes.length;
};

/** Where to go now: feeds the arrow on the edge and the simulator's pilot. */
export const projectMissionGoal = (state: MissionState, x: number, y: number): MissionPoint | null => {
  if (state.outcome !== "ACTIVE") return null;
  if (state.kind === "REACTOR" || state.kind === "LIGHT" || state.kind === "ESCORT") return state.anchor;
  const open = state.nodes.filter((item) => !item.done && !item.carried);
  if (state.kind === "HAUL") {
    const carried = state.nodes.filter((item) => item.carried).length;
    if (carried >= 3 || (open.length === 0 && carried > 0)) return state.anchor;
  }
  if (state.kind === "ZONES") return open[0] ?? null;
  return open.reduce<MissionNode | null>((best, item) =>
    !best || far(item, x, y) < far(best, x, y) ? item : best, null);
};

/** What to do this very moment, and the one word that belongs next to the goal. */
export interface MissionHint { text: Bilingual; cue: Bilingual | null; at: MissionPoint | null; working: boolean }
const say = (es: string, en: string): Bilingual => ({ es, en });

/**
 * ES-19A — a mission explains itself while it is played: the line follows what
 * the pilot is doing instead of repeating the rule.
 */
export const projectMissionHint = (state: MissionState, x: number, y: number): MissionHint | null => {
  if (state.outcome !== "ACTIVE") return null;
  const goal = projectMissionGoal(state, x, y);
  if (!goal) return null;
  const gap = far(goal, x, y);
  const hint = (text: Bilingual, cue: Bilingual | null = null, working = false): MissionHint =>
    ({ text, cue, at: goal, working });
  const percent = (value: number) => say(`${Math.round(value * 100)} %`, `${Math.round(value * 100)}%`);
  const { progress = 0 } = goal as Partial<MissionNode>;
  if (state.helped && !state.helped.done) {
    return { text: say("Tus ORBI trabajan ahí por ti", "Your ORBI are working there for you"),
      cue: percent(state.helped.progress), at: state.helped, working: true };
  }
  switch (state.kind) {
    case "TOWERS":
      if (gap <= TOWER_REACH) return hint(say("¡Así! No te alejes: está despertando", "That's it! Stay close: it is waking up"), percent(progress), true);
      if (progress > 0) return hint(say("Vuelve a su círculo: quedó a medias", "Go back to its circle: it is half awake"), say("Vuelve", "Come back"));
      if (gap < 420) return hint(say("Entra en el círculo de la estrella", "Step inside the star's circle"), say("Entra aquí", "Step in"));
      return hint(say("Sigue la flecha hasta una estrella apagada", "Follow the arrow to a dark star"));
    case "ZONES":
      if (gap <= ZONE_REACH) return hint(say("Aguanta dentro: si sales, se descarga", "Hold inside: leaving drains it"), percent(progress), true);
      return hint(say("Entra en el círculo amarillo", "Step inside the yellow circle"), say("Entra aquí", "Step in"));
    case "CAGES":
      if (gap <= CAGE_REACH) return hint(say("Haz Dash, o espera a su lado", "Dash, or wait beside it"), percent(progress), true);
      if (gap < 420) return hint(say("Atraviesa la jaula con el Dash", "Dash through the cage"), say("Dash", "Dash"));
      return hint(say("Sigue la flecha hasta un ORBI preso", "Follow the arrow to a captive ORBI"));
    case "SPARKS":
      if ((goal as MissionNode).clockMs < 0) return hint(say("¡Ahora! Está cansada: tócala", "Now! It is tired: touch it"), say("¡Ahora!", "Now!"), true);
      if (gap < 420) return hint(say("Síguela hasta que se canse, o usa el Dash", "Chase it until it tires, or Dash"));
      return hint(say("Sigue la flecha hasta una chispa", "Follow the arrow to a spark"));
    case "HAUL": {
      const carried = state.nodes.filter((item) => item.carried).length;
      if (goal === state.anchor) return hint(say("Al portal verde. El Dash lanza el último", "To the green portal. The Dash throws one"), say("Entrega aquí", "Deliver here"), true);
      const { cargo } = goal as Partial<MissionNode>;
      const cue = cargo ? CARGO[cargo].short : say("Tómalo", "Take it");
      if (carried > 0) return hint(say(`Llevas ${carried}. El Dash lanza el último`, `Carrying ${carried}. The Dash throws the last one`), cue);
      return hint(say("Toca un fragmento para llevártelo", "Touch a fragment to carry it"), cue);
    }
    case "LIGHT":
      if (gap > LIGHT_RADIUS) return hint(say("¡Vuelve a la luz! Afuera pierdes escudo", "Back to the light! Outside you lose shield"), say("Vuelve", "Come back"));
      return hint(say("Muévete con la luz", "Move with the light"), null, true);
    case "ESCORT":
      if (state.halted === "BLOCKED") return hint(say("Despeja a los enemigos que la frenan", "Clear the enemies that hold it"), say("Bloqueada", "Blocked"));
      if (state.halted === "FAR") return hint(say("Acércate al arca para que avance", "Get close to the ark so it moves"), say("Acércate", "Come closer"));
      return hint(say("Avanza: no te separes del arca", "It moves: stay with the ark"), null, true);
    case "REACTOR":
      if (state.underAttack) return hint(say("¡Lo atacan! Elimina a los que lo rodean", "Under attack! Clear those around it"), say("Defiéndelo", "Defend it"));
      if (gap <= REACTOR_REPAIR_REACH) return hint(say("Tu cercanía lo recupera", "Being near heals it"), null, true);
      return hint(say("Quédate cerca del sol para protegerlo", "Stay near the sun to protect it"));
  }
};

const walkPath = (state: MissionState, distance: number, loop: boolean): boolean => {
  let left = distance;
  while (left > 0) {
    const next = state.path[state.leg + 1];
    if (!next) {
      if (!loop) return true;
      state.leg = 0;
      state.anchor = { ...state.path[0] };
      continue;
    }
    const gap = far(next, state.anchor.x, state.anchor.y);
    if (gap <= left) {
      state.anchor = { ...next };
      state.leg += 1;
      left -= gap;
      if (gap === 0 && left === distance && !state.path[state.leg + 1] && !loop) return true;
      continue;
    }
    state.anchor.x += (next.x - state.anchor.x) / gap * left;
    state.anchor.y += (next.y - state.anchor.y) / gap * left;
    left = 0;
  }
  return !loop && state.leg >= state.path.length - 1;
};

export const stepMission = (state: MissionState, input: MissionInput): MissionEvent[] => {
  if (state.outcome !== "ACTIVE") return [];
  const events: MissionEvent[] = [];
  const { deltaMs, x, y } = input;
  const frames = deltaMs / 16.6;
  state.ageMs += deltaMs;
  const finish = (item: MissionNode) => {
    item.done = true;
    item.progress = 1;
    item.clockMs = 0;
    events.push({ type: "NODE_DONE", x: item.x, y: item.y });
  };

  /** 1 with ENERGY there, a share with only its ORBI, 0 alone. */
  state.helped = null;
  const hands = (item: MissionNode, reach: number) => {
    if (far(item, x, y) <= reach) return 1;
    if (!input.helpers?.some((helper) => far(item, helper.x, helper.y) <= reach)) return 0;
    state.helped = item;
    return input.helperShare ?? 0.6;
  };
  if (state.kind === "TOWERS") {
    for (const tower of state.nodes) {
      if (tower.done) {
        tower.clockMs += deltaMs;
        if (tower.clockMs >= TOWER_PULSE_MS) {
          tower.clockMs = 0;
          events.push({ type: "PULSE", x: tower.x, y: tower.y, radius: TOWER_PULSE_RADIUS });
        }
        continue;
      }
      tower.progress += hands(tower, TOWER_REACH) * deltaMs / TOWER_CHARGE_MS;
      if (tower.progress >= 1) finish(tower);
    }
  } else if (state.kind === "ZONES") {
    const zone = state.nodes.find((item) => !item.done);
    if (zone) {
      const inside = hands(zone, ZONE_REACH);
      zone.progress = Math.max(0, zone.progress + (inside || -0.45) * deltaMs / ZONE_HOLD_MS);
      if (zone.progress >= 1) {
        finish(zone);
        events.push({ type: "PULSE", x: zone.x, y: zone.y, radius: 300 });
      }
    }
  } else if (state.kind === "CAGES") {
    for (const cage of state.nodes) {
      const working = hands(cage, CAGE_REACH);
      if (cage.done || working === 0) continue;
      // Staying close also opens it, for whoever cannot use the Dash.
      cage.progress = input.dashing && working === 1 ? 1 : cage.progress + working * deltaMs / CAGE_STAND_MS;
      if (cage.progress >= 1) finish(cage);
    }
  } else if (state.kind === "SPARKS") {
    for (const spark of state.nodes) {
      if (spark.done) continue;
      const distance = far(spark, x, y);
      if (distance <= SPARK_REACH + (input.dashing ? 26 : 0)) { finish(spark); continue; }
      // clockMs counts up while running and down, from below zero, while tired.
      if (spark.clockMs < 0) {
        spark.clockMs = Math.min(0, spark.clockMs + deltaMs);
        spark.vx *= 0.9 ** frames;
        spark.vy *= 0.9 ** frames;
      } else if (distance < SPARK_SCARE) {
        spark.clockMs += deltaMs;
        // Away from ENERGY, but never into a corner where it would freeze.
        const awayX = (spark.x - x) / (distance || 1) + (WORLD_WIDTH / 2 - spark.x) / WORLD_WIDTH * 1.5;
        const awayY = (spark.y - y) / (distance || 1) + (WORLD_HEIGHT / 2 - spark.y) / WORLD_HEIGHT * 1.7;
        const length = Math.hypot(awayX, awayY) || 1;
        const turn = Math.min(1, 0.22 * frames);
        spark.vx += (awayX / length * SPARK_SPEED - spark.vx) * turn;
        spark.vy += (awayY / length * SPARK_SPEED - spark.vy) * turn;
        if (spark.clockMs >= SPARK_RUN_MS) spark.clockMs = -SPARK_TIRED_MS;
      } else {
        spark.clockMs = Math.max(0, spark.clockMs - deltaMs * 0.5);
        spark.vx *= 0.94 ** frames;
        spark.vy *= 0.94 ** frames;
      }
      spark.x = clampX(spark.x + spark.vx * frames);
      spark.y = clampY(spark.y + spark.vy * frames);
    }
  } else if (state.kind === "HAUL") {
    let carried = state.nodes.filter((item) => item.carried);
    if (input.wasHit && carried.length > 0) {
      const lost = carried[carried.length - 1];
      const angle = state.ageMs * 0.01;
      lost.carried = false;
      lost.clockMs = 900;
      lost.x = clampX(x + Math.cos(angle) * 110);
      lost.y = clampY(y + Math.sin(angle) * 90);
      events.push({ type: "DROPPED", x: lost.x, y: lost.y });
      carried = carried.filter((item) => item !== lost);
    }
    // The Dash throws the last one ahead: a weapon, a relief, or a delivery if it lands in the portal.
    const throws = input.dashing && !state.wasDashing && !input.wasHit;
    state.wasDashing = input.dashing;
    const moved = Math.hypot(input.movedX ?? 0, input.movedY ?? 0);
    if (throws && carried.length > 0 && moved > 0.01) {
      const thrown = carried[carried.length - 1];
      thrown.carried = false;
      thrown.clockMs = 1_500;
      thrown.x = clampX(x + (input.movedX ?? 0) / moved * THROW_DISTANCE);
      thrown.y = clampY(y + (input.movedY ?? 0) / moved * THROW_DISTANCE);
      carried = carried.filter((item) => item !== thrown);
      const delivered = far(state.anchor, thrown.x, thrown.y) <= PAD_REACH;
      events.push({ type: "THROWN", x: thrown.x, y: thrown.y, cargo: thrown.cargo, delivered });
      if (delivered) { thrown.x = state.anchor.x; thrown.y = state.anchor.y; finish(thrown); }
    }
    const atPad = far(state.anchor, x, y) <= PAD_REACH;
    for (const item of state.nodes) {
      if (item.done) continue;
      if (item.carried) {
        // A trail of light behind ENERGY.
        const place = carried.indexOf(item) + 1;
        const gap = far(item, x, y);
        const rest = 30 + place * 24;
        if (gap > rest) {
          const pull = Math.min(gap - rest, gap * 0.16 * frames);
          item.x += (x - item.x) / gap * pull;
          item.y += (y - item.y) / gap * pull;
        }
        if (atPad) { item.carried = false; item.x = state.anchor.x; item.y = state.anchor.y; finish(item); }
        continue;
      }
      item.clockMs = Math.max(0, item.clockMs - deltaMs);
      if (item.clockMs === 0 && far(item, x, y) <= CRYSTAL_REACH) {
        item.carried = true;
        item.progress = 0.5;
        events.push({ type: "PICKED", x: item.x, y: item.y, cargo: item.cargo });
      } else if (!item.carried) item.progress = 0;
    }
  } else if (state.kind === "REACTOR") {
    const { x: rx, y: ry } = state.anchor;
    let attackers = 0;
    for (const enemy of input.enemies) {
      if (enemy.isDead || enemy.isBoss) continue;
      if (Math.hypot(enemy.x - rx, enemy.y - ry) < REACTOR_RADIUS + enemy.size + 8) attackers += 1;
    }
    const wasUnder = state.underAttack;
    state.underAttack = attackers > 0;
    if (state.underAttack) {
      state.integrity -= Math.min(3, attackers) * 4.2 * deltaMs / 1_000;
      if (!wasUnder) events.push({ type: "UNDER_ATTACK", x: rx, y: ry });
    } else if (far(state.anchor, x, y) <= REACTOR_REPAIR_REACH) {
      state.integrity = Math.min(100, state.integrity + 4 * deltaMs / 1_000);
    }
    // The reactor helps whoever defends it.
    state.coldMs += deltaMs;
    if (state.coldMs >= 5_200) {
      state.coldMs = 0;
      events.push({ type: "PULSE", x: rx, y: ry, radius: 170 });
    }
    if (state.integrity <= 0) {
      state.integrity = 0;
      state.outcome = "FAILED";
      events.push({ type: "FAILED", x: rx, y: ry });
    }
    return events;
  } else if (state.kind === "LIGHT") {
    walkPath(state, 1.55 * frames, true);
    if (far(state.anchor, x, y) <= LIGHT_RADIUS) {
      state.lightMs += deltaMs;
      state.coldMs = Math.max(0, state.coldMs - deltaMs * 2);
    } else {
      state.coldMs += deltaMs;
      if (state.coldMs >= LIGHT_GRACE_MS + 900) {
        state.coldMs = LIGHT_GRACE_MS;
        events.push({ type: "COLD", x, y });
      }
    }
    if (state.lightMs >= LIGHT_NEEDED_MS) state.outcome = "DONE";
  } else {
    const blocked = input.enemies.some((enemy) => !enemy.isDead && !enemy.isBoss &&
      Math.hypot(enemy.x - state.anchor.x, enemy.y - state.anchor.y) < ESCORT_CLEAR);
    const near = far(state.anchor, x, y) <= ESCORT_REACH;
    state.halted = !near ? "FAR" : blocked ? "BLOCKED" : "NONE";
    // Slowed, never stuck: a clinging enemy cannot ruin the trip alone.
    if (near && walkPath(state, ESCORT_SPEED * (blocked ? 0.3 : 1) * frames, false)) state.outcome = "DONE";
  }

  if (state.nodes.length > 0 && state.nodes.every((item) => item.done)) state.outcome = "DONE";
  // Read back through the type: the branches above may have closed the mission.
  if ((state.outcome as MissionOutcome) === "DONE") {
    const last = state.nodes[state.nodes.length - 1] ?? state.anchor;
    events.push({ type: "COMPLETE", x: last.x, y: last.y });
  }
  return events;
};

/** The sector ended. Whoever kept the reactor standing made it. */
export const closeMission = (state: MissionState): MissionOutcome => {
  if (state.outcome === "ACTIVE") state.outcome = state.kind === "REACTOR" ? "DONE" : "MISSED";
  return state.outcome;
};

/** Killing everyone no longer cuts a mission short. */
export const holdsSectorOpen = (state: MissionState | null): boolean =>
  state !== null && state.outcome === "ACTIVE" && state.kind !== "REACTOR";

/** Nearly half of the common enemies go for the reactor instead of ENERGY. */
export const huntsReactor = (
  state: MissionState | null, enemyId: string, distanceToPlayer: number,
): boolean => {
  if (!state || state.kind !== "REACTOR" || state.outcome !== "ACTIVE" || distanceToPlayer < 130) return false;
  let hash = 0;
  for (let index = 0; index < enemyId.length; index += 1) hash = (hash * 31 + enemyId.charCodeAt(index)) | 0;
  return Math.abs(hash) % 100 < 48;
};
