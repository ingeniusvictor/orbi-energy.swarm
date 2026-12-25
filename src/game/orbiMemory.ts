import type { OrbiEnergyId } from "./types";

/**
 * ES-25A — an ORBI remembers what it did, and one day that makes it someone.
 * Nobody chooses the trait: the deeds do, and the same deeds always give the
 * same one. A trait changes how that ORBI behaves; it never raises a number.
 */
export type OrbiDeed =
  /** Enemies its shots brought down. */
  | "KILL"
  /** Enemy shots it stopped with its own body. */
  | "BLOCK"
  /** Times it was freed from someone who had taken it. */
  | "RESCUED"
  /** Reactions its energy completed. */
  | "REACTION"
  /** Orders it went out to answer. */
  | "SIGNAL"
  /** Seconds it stayed on guard, alone. */
  | "POST"
  /** Blows it landed on a boss. */
  | "BOSS"
  /** Sectors where it was the one next to ENERGY at its worst moment. */
  | "BRINK"
  /** Sectors it flew from beginning to end. */
  | "SECTOR";

export type OrbiTrait =
  | "SURVIVOR" | "BRAVE" | "GUARDIAN" | "SENTINEL" | "MESSENGER"
  | "ALCHEMIST" | "SLAYER" | "HUNTER" | "VETERAN";

type Bilingual = Readonly<Record<"es" | "en", string>>;
interface TraitSpec {
  deed: OrbiDeed;
  needs: number;
  name: Bilingual;
  /** Why it is who it is, with the number of its deeds. */
  because: (count: number) => Bilingual;
  /** What it does from now on. */
  does: Bilingual;
}

/** Rarest first: when one deed completes two traits, the rarer one wins. */
export const TRAITS: Readonly<Record<OrbiTrait, TraitSpec>> = {
  SURVIVOR: { deed: "RESCUED", needs: 1, name: { es: "Superviviente", en: "Survivor" },
    because: () => ({ es: "Lo rescataste.", en: "You rescued it." }),
    does: { es: "Ningún Ladrón volverá a llevárselo.", en: "No Thief will ever take it again." } },
  BRAVE: { deed: "BRINK", needs: 1, name: { es: "Valiente", en: "Brave" },
    because: () => ({ es: "Se quedó a tu lado cuando casi caes.", en: "It stayed by you when you almost fell." }),
    does: { es: "Con tu escudo bajo dispara el doble de rápido.", en: "When your shield is low it fires twice as fast." } },
  GUARDIAN: { deed: "BLOCK", needs: 6, name: { es: "Guardián", en: "Guardian" },
    because: (count) => ({ es: `Paró ${count} disparos.`, en: `It stopped ${count} shots.` }),
    does: { es: "Se cruza ante un disparo que iba hacia ti, en cualquier formación.", en: "It throws itself in front of a shot meant for you, in any formation." } },
  SENTINEL: { deed: "POST", needs: 30, name: { es: "Centinela", en: "Sentinel" },
    because: (count) => ({ es: `Estuvo ${count} segundos de guardia.`, en: `It stood guard for ${count} seconds.` }),
    does: { es: "De guardia también dispara.", en: "It also shoots while on guard." } },
  MESSENGER: { deed: "SIGNAL", needs: 4, name: { es: "Mensajero", en: "Messenger" },
    because: (count) => ({ es: `Respondió ${count} señales.`, en: `It answered ${count} signals.` }),
    does: { es: "Acude a cualquier señal, aunque no sea su oficio.", en: "It answers any signal, even outside its trade." } },
  ALCHEMIST: { deed: "REACTION", needs: 22, name: { es: "Alquimista", en: "Alchemist" },
    because: (count) => ({ es: `Completó ${count} reacciones.`, en: `It completed ${count} reactions.` }),
    does: { es: "Sus reacciones no esperan turno.", en: "Its reactions never wait their turn." } },
  SLAYER: { deed: "BOSS", needs: 45, name: { es: "Rompejefes", en: "Boss breaker" },
    because: (count) => ({ es: `Le dio ${count} golpes a un jefe.`, en: `It landed ${count} blows on a boss.` }),
    does: { es: "Con un jefe delante no mira a nadie más.", en: "With a boss in sight it looks at nobody else." } },
  HUNTER: { deed: "KILL", needs: 24, name: { es: "Cazador", en: "Hunter" },
    because: (count) => ({ es: `Derribó ${count} enemigos.`, en: `It brought down ${count} enemies.` }),
    does: { es: "Remata primero al que está herido.", en: "It finishes the wounded one first." } },
  VETERAN: { deed: "SECTOR", needs: 7, name: { es: "Veterano", en: "Veteran" },
    because: (count) => ({ es: `Voló ${count} sectores contigo.`, en: `It flew ${count} sectors with you.` }),
    does: { es: "Enseña: quien llega nuevo empieza en nivel 2.", en: "It teaches: newcomers start at level 2." } },
};
export const TRAIT_ORDER = Object.keys(TRAITS) as OrbiTrait[];
/** A swarm of heroes of one kind would be nobody: two of each at most. */
export const TRAIT_CROWD = 2;

export type Deeds = Partial<Record<OrbiDeed, number>>;
export interface OrbiRecord { energy: OrbiEnergyId; deeds: Deeds; trait: OrbiTrait | null; readyAtMs: number }
export interface SwarmMemory { byId: Map<string, OrbiRecord>; crowd: Partial<Record<OrbiTrait, number>> }
export const createSwarmMemory = (): SwarmMemory => ({ byId: new Map(), crowd: {} });

type Actor = { id: string; energyId?: OrbiEnergyId };

/** Writes one deed down. Returns the trait it completes, once in a lifetime. */
export const remember = (memory: SwarmMemory, who: Actor | undefined, deed: OrbiDeed, amount = 1): OrbiTrait | null => {
  if (!who?.energyId || who.energyId === "GAIA" || !(amount > 0)) return null;
  let record = memory.byId.get(who.id);
  if (!record) memory.byId.set(who.id, record = { energy: who.energyId, deeds: {}, trait: null, readyAtMs: 0 });
  record.deeds[deed] = (record.deeds[deed] ?? 0) + amount;
  if (record.trait) return null;
  const { deeds } = record;
  const trait = TRAIT_ORDER.find((one) =>
    (deeds[TRAITS[one].deed] ?? 0) >= TRAITS[one].needs && (memory.crowd[one] ?? 0) < TRAIT_CROWD);
  if (!trait) return null;
  record.trait = trait;
  memory.crowd[trait] = (memory.crowd[trait] ?? 0) + 1;
  return trait;
};

export const traitOf = (memory: SwarmMemory, id: string): OrbiTrait | null => memory.byId.get(id)?.trait ?? null;
export const hasTrait = (memory: SwarmMemory, id: string, trait: OrbiTrait): boolean => memory.byId.get(id)?.trait === trait;
export const anyWith = (memory: SwarmMemory, trait: OrbiTrait): boolean => (memory.crowd[trait] ?? 0) > 0;
/** Who already is somebody, in the order they fly. */
export const heroesOf = (memory: SwarmMemory, members: readonly { id: string; energyId?: OrbiEnergyId; level: number }[]) =>
  members.flatMap(({ id, energyId, level }) => {
    const trait = traitOf(memory, id);
    return trait && energyId ? [{ id, energy: energyId, level, trait, count: deedsOf(memory, id, TRAITS[trait].deed) }] : [];
  });
export const deedsOf = (memory: SwarmMemory, id: string, deed: OrbiDeed): number => Math.floor(memory.byId.get(id)?.deeds[deed] ?? 0);

/** Whoever leaves the swarm for good frees its place among the heroes. */
export const forget = (memory: SwarmMemory, id: string): void => {
  const record = memory.byId.get(id);
  if (!record) return;
  if (record.trait) memory.crowd[record.trait] = Math.max(0, (memory.crowd[record.trait] ?? 1) - 1);
  memory.byId.delete(id);
};

// --- what each one does -------------------------------------------------
export const GUARDIAN_REACH = 78;
export const GUARDIAN_REST_MS = 5_000;
export const BRAVE_SHIELD = 30;
export const BRAVE_PACE = 2;
export const HUNTER_WOUND = 0.6;
export const BRINK_SHIELD = 26;
/** How many extra level-ups a newcomer owes to its teacher. */
export const TAUGHT_LEVEL = 2;

/** The Guardian that may cross in front of this shot now, if there is one. */
export const readyGuardian = <M extends Actor>(memory: SwarmMemory, members: readonly M[], nowMs: number): M | null => {
  if (!anyWith(memory, "GUARDIAN")) return null;
  for (const member of members) {
    const record = memory.byId.get(member.id);
    if (record?.trait === "GUARDIAN" && record.readyAtMs <= nowMs) return member;
  }
  return null;
};
/** Is this shot really going to reach ENERGY? Only then it is worth a leap. */
export const threatens = (
  shot: { x: number; y: number; vx: number; vy: number; size: number }, pilot: { x: number; y: number },
): boolean => {
  const speed = Math.hypot(shot.vx, shot.vy);
  if (speed < 0.6) return false;
  const dx = pilot.x - shot.x, dy = pilot.y - shot.y;
  const ahead = (dx * shot.vx + dy * shot.vy) / speed;
  if (ahead < 0 || ahead > GUARDIAN_REACH) return false;
  return Math.abs(dx * shot.vy - dy * shot.vx) / speed < 15 + shot.size;
};

export interface TraitNotice { energy: OrbiEnergyId; trait: OrbiTrait; count: number; ageMs: number }
export const TRAIT_NOTICE_MS = 4_600;
export const traitNoticeText = ({ energy, trait, count }: TraitNotice, language: "es" | "en"): { title: string; text: string } => {
  const spec = TRAITS[trait];
  return {
    title: language === "es" ? `${energy} ya es ${spec.name.es}` : `${energy} is now a ${spec.name.en}`,
    text: `${spec.because(count)[language]} ${spec.does[language]}`,
  };
};
