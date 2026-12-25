/**
 * ES-27 — what the engine needs to know about the two bosses of the duels:
 * their names for each phase and attack, and a single way to step, hurt and
 * read them. The engine keeps its own damage, panel, sounds and rewards.
 */
import { cacophonyDamage, cacophonyPhase, createCacophony, heldParts, loose, stepCacophony, type Part, type Stolen } from "./bossCacophony";
import { createReverse, REVERSE_BLOWS, reverseDamage, reverseEnergies, reversePhase, stepReverse, type ReverseEnergy } from "./bossReverse";
import type { Blow, Point } from "./bossShapes";
import { stepSeconds, type ScoreWorld } from "./swarmScore";
import type { BossChassisId, Enemy, OrbiEnergyId } from "./types";

type Bilingual = Readonly<Record<"es" | "en", string>>;
const both = (es: string, en: string): Bilingual => ({ es, en });
export type DuelBossId = Extract<BossChassisId, "REVERSE" | "CACOPHONY">;
export const isDuelBoss = (id: BossChassisId | null | undefined): id is DuelBossId => id === "REVERSE" || id === "CACOPHONY";

export const DUEL_PHASES: Readonly<Record<DuelBossId, readonly [Bilingual, Bilingual]>> = {
  REVERSE: [both("Fase 2: dos reflejos seguidos", "Phase 2: two reflections in a row"), both("Fase 3: todo lo que dejaste", "Phase 3: everything you left")],
  CACOPHONY: [both("Fase 2: tocan de a dos", "Phase 2: they play in pairs"), both("Fase 3: suena todo", "Phase 3: everything plays")],
};
const PART_LABELS: Readonly<Record<Part, Bilingual>> = {
  DRUM: both("Tambor: entra en el hueco del anillo", "Drum: step into the gap of the ring"),
  BASS: both("Bajo: sal de las cuerdas", "Bass: leave the strings"),
  BELL: both("Campana: no te quedes quieto", "Bell: do not stand still"),
};

/** The state each one is born with. The beat is the one of the music of the place. */
export const birthOf = (id: DuelBossId, swarm: readonly { energyId?: OrbiEnergyId; level: number }[], scene: ScoreWorld): Pick<Enemy, "reverse" | "cacophony"> =>
  id === "REVERSE" ? { reverse: createReverse(reverseEnergies(swarm)) } : { cacophony: createCacophony(stepSeconds(scene, "BOSS") * 4_000) };
export const duelBlows = (boss: Enemy | null): readonly Blow[] => boss?.reverse?.blows ?? boss?.cacophony?.blows ?? [];
/** How much a shot does, by who fires it and what the boss is doing. */
export const duelDamage = (boss: Enemy, energy: OrbiEnergyId | undefined): number =>
  boss.reverse ? reverseDamage(boss.reverse, energy) : boss.cacophony ? cacophonyDamage(boss.cacophony) : 1;

export interface DuelInput {
  deltaMs: number;
  pilot: Point;
  swarm: readonly (Point & { energyId?: OrbiEnergyId })[];
  musicInMs: number | null;
  /** How far to each side the mirror may go: always inside what the pilot sees. */
  mirrorRoom: number;
}
export interface DuelNews {
  /** A new phase starts: nothing hits while it is announced. */
  phase: 2 | 3 | null;
  attack: Bilingual | null;
  /** It can be hurt the most. */
  open: boolean;
  opened: boolean;
  announced: readonly ReverseEnergy[] | null;
  landed: number;
  hits: readonly Blow[];
  pull: Point | null;
  stole: readonly Stolen[];
  took: Stolen | null;
  silence: boolean;
}
const QUIET: DuelNews = { phase: null, attack: null, open: false, opened: false, announced: null, landed: 0, hits: [], pull: null, stole: [], took: null, silence: false };
const PAUSE_MS = 1_500, MIRROR_SPEED = 0.075;

export const stepDuelBoss = (boss: Enemy, input: DuelInput): DuelNews => {
  const { reverse, cacophony } = boss, { deltaMs, pilot } = input;
  const phase = (reverse ? reversePhase : cacophonyPhase)(boss.health, boss.maxHealth);
  if (phase > (boss.bossPhase ?? 1)) {
    boss.bossPhase = phase;
    if (reverse) Object.assign(reverse, { stage: "REST", leftMs: PAUSE_MS, blows: [], speaking: [], pullMs: 0 });
    if (cacophony) { cacophony.blows = []; cacophony.hushMs = Math.max(cacophony.hushMs, PAUSE_MS); }
    return { ...QUIET, phase: phase === 3 ? 3 : 2 };
  }
  if (reverse) {
    // A mirror stands where you would be on the other side. It never moves while it strikes.
    reverse.glassX ??= boss.x;
    if (reverse.stage !== "STRIKE") {
      const gap = reverse.glassX + Math.max(-input.mirrorRoom, Math.min(input.mirrorRoom, reverse.glassX - pilot.x)) - boss.x;
      boss.x += Math.sign(gap) * Math.min(Math.abs(gap), MIRROR_SPEED * deltaMs);
    }
    const step = stepReverse(reverse, boss, pilot, deltaMs, phase), { speaking } = reverse;
    return {
      ...QUIET, announced: step.announced, landed: step.landed, hits: step.hits, pull: step.pull, opened: step.dazzled, open: reverse.stage === "DAZZLED",
      // It says whose power it is: that is what was left out.
      attack: reverse.stage !== "STRIKE" || speaking.length === 0 ? null
        : speaking.length > 1 ? both(`${speaking.join(" + ")} al revés`, `${speaking.join(" + ")} reversed`)
          : both(`${speaking[0]} al revés: ${REVERSE_BLOWS[speaking[0]].es.toLowerCase()}`, `${speaking[0]} reversed: ${REVERSE_BLOWS[speaking[0]].en.toLowerCase()}`),
    };
  }
  if (!cacophony) return QUIET;
  const step = stepCacophony(cacophony, { deltaMs, boss, pilot, phase, swarm: input.swarm, musicInMs: input.musicInMs });
  const kinds = new Set(cacophony.blows.filter(({ inMs }) => inMs > 0).map(({ shape }) => shape.kind));
  const parts = (["DRUM", "BASS", "BELL"] as const).filter((part) => kinds.has(part === "DRUM" ? "RING" : part === "BASS" ? "LANE" : "DISC"));
  return {
    ...QUIET, landed: step.landed.length, hits: step.hits, stole: step.stole, took: step.took, silence: step.silence,
    open: cacophony.exposedMs > 0, opened: Boolean(step.took),
    attack: parts.length === 1 ? PART_LABELS[parts[0]] : parts.length > 1 ? both("Suenan juntos: busca el hueco", "They play together: find the gap")
      : heldParts(cacophony).length > 0 && loose(cacophony) >= 1 ? both("Toca los instrumentos para recuperarlos", "Touch the instruments to take them back") : null,
  };
};
